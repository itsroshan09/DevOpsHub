package com.roshan.devopshub.audit;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ActivityService {

    private final AuditEventRepository auditEventRepository;

    public ActivityService(AuditEventRepository auditEventRepository) {
        this.auditEventRepository = auditEventRepository;
    }

    @Transactional(readOnly = true)
    public Page<ActivityEventResponse> getActivity(Pageable pageable) {
        return auditEventRepository
                .findAllByOrderByCreatedAtDescIdDesc(pageable)
                .map(ActivityEventResponse::from);
    }
}