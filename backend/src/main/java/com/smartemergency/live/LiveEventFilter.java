package com.smartemergency.live;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/** After every successful change (POST, PUT, PATCH, DELETE under /api) records a real-time event. */
public class LiveEventFilter extends OncePerRequestFilter {
    private final LiveEventService live;

    public LiveEventFilter(LiveEventService live) { this.live = live; }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest req) {
        String p = req.getRequestURI();
        String m = req.getMethod();
        return !p.startsWith("/api/") || p.startsWith("/api/auth/") || p.startsWith("/api/health")
                || "GET".equals(m) || "OPTIONS".equals(m) || "HEAD".equals(m);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        chain.doFilter(req, res);
        if (res.getStatus() < 400) {
            String[] parts = req.getRequestURI().split("/");   // "", "api", "<area>", ...
            String area = parts.length > 2 ? parts[2] : "api";
            try {
                live.record(area.length() > 20 ? area.substring(0, 20) : area, req.getRequestURI());
            } catch (Exception ignored) {
                // a missing event must never break a request; the pages still refresh every 30 s
            }
        }
    }
}
