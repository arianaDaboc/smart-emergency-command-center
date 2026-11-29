package com.smartemergency.live;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import com.smartemergency.domain.AppEvent;
import com.smartemergency.repo.AppEventRepository;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Real-time updates. Every change is stored in the app_event table; every second each server instance reads the
 * new rows and sends them to its own WebSocket clients. Going through the database means that a change made on
 * one server reaches the users connected to the other servers too (high availability setup).
 */
@Service
public class LiveEventService {
    private static final Logger log = LoggerFactory.getLogger(LiveEventService.class);
    private final AppEventRepository events;
    private final LiveSocketHandler sockets;
    private final AtomicLong lastId = new AtomicLong(-1);

    public LiveEventService(AppEventRepository events, LiveSocketHandler sockets) {
        this.events = events;
        this.sockets = sockets;
    }

    /** Called after a successful change made through the API. */
    public void record(String area, String path) {
        events.save(new AppEvent(area, path != null && path.length() > 255 ? path.substring(0, 255) : path));
    }

    @Scheduled(fixedDelay = 1000, initialDelay = 2000)
    public void push() {
        try {
            if (lastId.get() < 0) {
                lastId.set(events.maxId());  // do not replay old events after a restart
                return;
            }
            List<AppEvent> fresh = events.findTop200ByIdGreaterThanOrderByIdAsc(lastId.get());
            for (AppEvent e : fresh) {
                sockets.broadcast("{\"type\":\"change\",\"area\":\"" + e.getArea() + "\",\"id\":" + e.getId() + "}");
                lastId.set(e.getId());
            }
        } catch (Exception e) {
            log.warn("Real-time events not available: {}", e.getMessage());
        }
    }

    @Scheduled(fixedDelay = 600_000, initialDelay = 60_000)
    public void cleanUp() {
        try {
            events.deleteOlderThan(Instant.now().minus(Duration.ofHours(1)));
        } catch (Exception e) {
            log.debug("Event clean-up skipped: {}", e.getMessage());
        }
    }
}
