
package com.roshan.devopshub.metrics;

import com.roshan.devopshub.metrics.dto.EngineeringMetricsResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/metrics")
public class EngineeringMetricsController {

    private final EngineeringMetricsService metricsService;

    public EngineeringMetricsController(
            EngineeringMetricsService metricsService
    ) {
        this.metricsService = metricsService;
    }

    @GetMapping("/engineering")
    public EngineeringMetricsResponse getEngineeringMetrics(
            @RequestParam(defaultValue = "30") int days
    ) {
        return metricsService.getEngineeringMetrics(days);
    }
}
