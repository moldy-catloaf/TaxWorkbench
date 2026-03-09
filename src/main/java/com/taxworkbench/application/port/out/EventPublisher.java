package com.taxworkbench.application.port.out;

import com.taxworkbench.domain.event.DomainEvent;

public interface EventPublisher {

    void publish(DomainEvent event);
}
