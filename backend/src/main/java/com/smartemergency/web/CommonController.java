package com.smartemergency.web;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.smartemergency.service.CrewService;
import com.smartemergency.service.DisasterService;
import com.smartemergency.web.Dto.*;

import java.util.List;

/** Endpoints available to every logged-in user. */
@RestController
@RequestMapping("/api/common")
public class CommonController {
    private final CrewService crew;
    private final DisasterService disaster;

    public CommonController(CrewService crew, DisasterService disaster) {
        this.crew = crew;
        this.disaster = disaster;
    }

    @GetMapping("/hospitals")
    public List<HospitalView> hospitals() { return crew.hospitals(); }

    /** Disaster Mode state, shown as a banner to every user. */
    @GetMapping("/disaster")
    public DisasterStatus disaster() { return disaster.status(); }
}
