package com.smartemergency.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/** A phone call received by the dispatch center. */
@Entity
@Table(name = "phone_call")
@Getter @Setter @NoArgsConstructor
public class PhoneCall {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String callerName;
    private String callerPhone;
    private String address;
    private String summary;
    @Enumerated(EnumType.STRING)
    private CallOutcome outcome = CallOutcome.OPEN;
    private Long incidentId;
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "received_by_id")
    private User receivedBy;
    private Instant receivedAt = Instant.now();
}
