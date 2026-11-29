package com.smartemergency.live;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.http.server.ServletServerHttpRequest;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;
import org.springframework.web.socket.server.HandshakeInterceptor;
import com.smartemergency.config.JwtService;
import com.smartemergency.domain.User;
import com.smartemergency.repo.UserRepository;

import java.util.Map;
import java.util.Optional;

/**
 * WebSocket endpoint /ws?token=<JWT>. The connection is accepted only for a valid token of an enabled account.
 */
@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {
    private final LiveSocketHandler handler;
    private final JwtService jwt;
    private final UserRepository users;
    private final String[] origins;

    public WebSocketConfig(LiveSocketHandler handler, JwtService jwt, UserRepository users,
                           @Value("${secc.cors.allowed-origins:http://localhost:5173}") String origins) {
        this.handler = handler;
        this.jwt = jwt;
        this.users = users;
        this.origins = origins.split("\\s*,\\s*");
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(handler, "/ws")
                .addInterceptors(new TokenInterceptor())
                .setAllowedOrigins(origins);
    }

    private class TokenInterceptor implements HandshakeInterceptor {
        @Override
        public boolean beforeHandshake(ServerHttpRequest request, ServerHttpResponse response,
                                       WebSocketHandler wsHandler, Map<String, Object> attributes) {
            if (!(request instanceof ServletServerHttpRequest servlet)) return false;
            String token = servlet.getServletRequest().getParameter("token");
            if (token == null || token.isBlank()) return false;
            Optional<User> user;
            try {
                user = users.findById(jwt.userId(token));
            } catch (Exception e) {
                return false;
            }
            if (user.isEmpty() || !user.get().isEnabled()) return false;
            attributes.put("userId", user.get().getId());
            attributes.put("role", user.get().getRole().name());
            return true;
        }

        @Override
        public void afterHandshake(ServerHttpRequest request, ServerHttpResponse response,
                                   WebSocketHandler wsHandler, Exception exception) { }
    }
}
