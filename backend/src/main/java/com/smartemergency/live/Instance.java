package com.smartemergency.live;

import java.net.InetAddress;
import java.util.UUID;

/** Name of this server instance (host name), shown by the health check and the WebSocket greeting. */
public final class Instance {
    public static final String NAME = resolve();

    private Instance() {}

    private static String resolve() {
        String env = System.getenv("SECC_INSTANCE");
        if (env != null && !env.isBlank()) return env;
        try {
            return InetAddress.getLocalHost().getHostName();
        } catch (Exception e) {
            return "secc-" + UUID.randomUUID().toString().substring(0, 8);
        }
    }
}
