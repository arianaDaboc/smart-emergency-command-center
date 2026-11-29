package com.smartemergency.repo;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;
import com.smartemergency.domain.AppEvent;

import java.time.Instant;
import java.util.List;

public interface AppEventRepository extends JpaRepository<AppEvent, Long> {
    List<AppEvent> findTop200ByIdGreaterThanOrderByIdAsc(Long id);

    @Query("select coalesce(max(e.id), 0L) from AppEvent e")
    long maxId();

    @Modifying
    @Transactional
    @Query("delete from AppEvent e where e.createdAt < :before")
    int deleteOlderThan(@Param("before") Instant before);
}
