package com.smartemergency.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/** A change made through the API; read by every server instance and pushed to the WebSocket clients. */
@Entity
@Table(name = "app_event")
@Getter @Setter @NoArgsConstructor
public class AppEvent {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String area;
    private String path;
    private Instant createdAt = Instant.now();

    public AppEvent(String area, String path) {
        this.area = area;
        this.path = path;
    }
}
