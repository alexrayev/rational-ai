import sys

pom_path = sys.argv[1]
with open(pom_path, "r", encoding="utf-8") as f:
    xml = f.read()

deps = [
    (
        "spring-boot-starter-security",
        """        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-security</artifactId>
        </dependency>""",
    ),
    (
        "spring-boot-starter-oauth2-resource-server",
        """        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-oauth2-resource-server</artifactId>
        </dependency>""",
    ),
    (
        "flyway-core",
        """        <dependency>
            <groupId>org.flywaydb</groupId>
            <artifactId>flyway-core</artifactId>
        </dependency>""",
    ),
    (
        "flyway-database-postgresql",
        """        <dependency>
            <groupId>org.flywaydb</groupId>
            <artifactId>flyway-database-postgresql</artifactId>
        </dependency>""",
    ),
]

additions = [snippet for artifact, snippet in deps if artifact not in xml]

if additions:
    replacement = "\n".join(additions) + "\n    </dependencies>"
    xml = xml.replace("    </dependencies>", replacement, 1)
    with open(pom_path, "w", encoding="utf-8") as f:
        f.write(xml)
    print("Injected missing multi-user dependencies into pom.xml")
else:
    print("All required dependencies already present in pom.xml")
