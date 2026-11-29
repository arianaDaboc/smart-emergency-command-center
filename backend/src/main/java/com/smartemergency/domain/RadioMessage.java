package com.smartemergency.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/** Text message on the radio channel of an incident (dispatcher and assigned crews). */
@Entity
@Table(name = "radio_message")
@Getter @Setter @NoArgsConstructor
public class RadioMessage {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long incidentId;
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "sender_id")
    private User sender;
    private String text;
    private Instant sentAt = Instant.now();
}
