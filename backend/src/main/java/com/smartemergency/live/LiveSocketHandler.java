package com.smartemergency.live;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Keeps the open WebSocket connections of this server instance and pushes the change events to them.
 * The messages only say which area changed; the pages then reload their data through the REST API,
 * so the normal role checks still apply.
 */
@Component
public class LiveSocketHandler extends TextWebSocketHandler {
    private static final Logger log = LoggerFactory.getLogger(LiveSocketHandler.class);
    private final Map<String, WebSocketSession> sessions = new ConcurrentHashMap<>();

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        WebSocketSession safe = new ConcurrentWebSocketSessionDecorator(session, 5000, 64 * 1024);
        sessions.put(session.getId(), safe);
        safe.sendMessage(new TextMessage("{\"type\":\"hello\",\"instance\":\"" + Instance.NAME + "\"}"));
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws Exception {
        // the client sends "ping" every 25 s so that proxies keep the connection open
        WebSocketSession safe = sessions.get(session.getId());
        if (safe != null && "ping".equals(message.getPayload())) safe.sendMessage(new TextMessage("{\"type\":\"pong\"}"));
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        sessions.remove(session.getId());
    }

    @Override
    public void handleTransportError(WebSocketSession session, Throwable exception) {
        sessions.remove(session.getId());
    }

    public int connections() { return sessions.size(); }

    public void broadcast(String json) {
        TextMessage msg = new TextMessage(json);
        sessions.values().forEach(s -> {
            try {
                if (s.isOpen()) s.sendMessage(msg);
            } catch (Exception e) {
                log.debug("Could not send to {}: {}", s.getId(), e.getMessage());
            }
        });
    }
}
