package com.rationalai.security;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwordEncoder;
    private final JwtEncoder jwtEncoder;

    public AuthController(JdbcTemplate jdbc, PasswordEncoder passwordEncoder, JwtEncoder jwtEncoder) {
        this.jdbc = jdbc;
        this.passwordEncoder = passwordEncoder;
        this.jwtEncoder = jwtEncoder;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest request) {
        var rows = jdbc.queryForList("""
            SELECT u.id::text AS id, u.full_name, u.email, u.password_hash,
                   wm.role, w.id::text AS workspace_id, w.name AS workspace_name
            FROM users u
            JOIN workspace_members wm ON u.id = wm.user_id
            JOIN workspaces w ON wm.workspace_id = w.id
            WHERE u.email = ?
            LIMIT 1
            """, request.email());

        if (rows.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid credentials"));
        }

        var row = rows.getFirst();
        String storedHash = (String) row.get("password_hash");
        if (!passwordEncoder.matches(request.password(), storedHash)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid credentials"));
        }

        Instant now = Instant.now();
        var claims = JwtClaimsSet.builder()
                .issuer("rational-ai-gateway")
                .issuedAt(now)
                .expiresAt(now.plus(24, ChronoUnit.HOURS))
                .subject((String) row.get("email"))
                .claim("userId", row.get("id"))
                .claim("role", row.get("role"))
                .claim("workspaceId", row.get("workspace_id"))
                .build();

        String token = jwtEncoder.encode(
                JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)
        ).getTokenValue();

        return ResponseEntity.ok(Map.of(
                "token", token,
                "user", Map.of(
                        "id", row.get("id"),
                        "fullName", row.get("full_name"),
                        "email", row.get("email"),
                        "role", row.get("role"),
                        "workspaceId", row.get("workspace_id"),
                        "workspaceName", row.get("workspace_name")
                )
        ));
    }

    public record LoginRequest(String email, String password) {}
}
