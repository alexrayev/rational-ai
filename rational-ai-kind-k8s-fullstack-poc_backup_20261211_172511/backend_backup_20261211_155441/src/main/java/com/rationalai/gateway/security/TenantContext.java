package com.rationalai.gateway.security;

public final class TenantContext {
    private static final ThreadLocal<String> CURRENT_TENANT = new ThreadLocal<>();

    private TenantContext() {}

    public static void setTenantId(String tenantId) {
        CURRENT_TENANT.set(tenantId);
    }

    public static String getTenantId() {
        String tid = CURRENT_TENANT.get();
        return (tid == null || tid.isBlank()) ? "tenant-alpha" : tid;
    }

    public static void clear() {
        CURRENT_TENANT.remove();
    }
}
