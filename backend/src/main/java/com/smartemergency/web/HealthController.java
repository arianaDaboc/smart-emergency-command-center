package com.smartemergency.web;

import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import com.smartemergency.live.Instance;
import com.smartemergency.live.LiveSocketHandler;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Public health check used by the load balancer and by Docker: 200 when the server and the database work,
 * 503 otherwise, so traffic is sent only to healthy instances.
 */
@RestController
public class HealthController {
    private final JdbcTemplate jdbc;
    private final LiveSocketHandler sockets;

    public HealthController(JdbcTemplate jdbc, LiveSocketHandler sockets) {
        this.jdbc = jdbc;
        this.sockets = sockets;
    }

    @GetMapping("/api/health")
    public ResponseEntity<Map<String, Object>> health() {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("instance", Instance.NAME);
        body.put("liveConnections", sockets.connections());
        long t0 = System.currentTimeMillis();
        try {
            jdbc.queryForObject("SELECT 1", Integer.class);
            body.put("status", "UP");
            body.put("database", "UP");
            body.put("databaseResponseMs", System.currentTimeMillis() - t0);
            return ResponseEntity.ok(body);
        } catch (Exception e) {
            body.put("status", "DOWN");
            body.put("database", "DOWN");
            return ResponseEntity.status(503).body(body);
        }
    }
}
