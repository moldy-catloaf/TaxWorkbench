package com.taxworkbench.domain.client;

import com.taxworkbench.domain.event.DomainEvent;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

public class Client {

    private Long id;
    private String name;
    private BizNo bizNo;
    private ClientType type;
    private ClientStatus status;
    private ClientTier tier;
    private String ceoName;
    private String contactEmail;
    private String contactPhone;
    private LocalDate contractStartDate;
    private String notes;
    private boolean deleted;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private Long version;

    private final List<DomainEvent> domainEvents = new ArrayList<>();

    public Client() {}

    public static Client create(String name, ClientType type, ClientTier tier,
                                 BizNo bizNo, String ceoName) {
        validateCorporateBizNo(type, bizNo);

        Client client = new Client();
        client.name = name;
        client.type = type;
        client.tier = tier;
        client.bizNo = bizNo;
        client.ceoName = ceoName;
        client.status = ClientStatus.ACTIVE;
        client.deleted = false;
        client.version = 0L;
        client.createdAt = LocalDateTime.now();
        client.updatedAt = LocalDateTime.now();
        return client;
    }

    public void changeName(String newName) {
        if (newName == null || newName.isBlank()) {
            throw new IllegalArgumentException("Client name cannot be blank");
        }
        String oldName = this.name;
        this.name = newName;
        this.updatedAt = LocalDateTime.now();
        domainEvents.add(new ClientNameChanged(this.id, oldName, newName));
    }

    public void changeStatus(ClientStatus newStatus) {
        ClientStatus oldStatus = this.status;
        this.status = newStatus;
        this.updatedAt = LocalDateTime.now();
        if (oldStatus == ClientStatus.ACTIVE && newStatus == ClientStatus.INACTIVE) {
            domainEvents.add(new ClientDeactivated(this.id));
        }
    }

    public void changeTier(ClientTier newTier) {
        ClientTier oldTier = this.tier;
        this.tier = newTier;
        this.updatedAt = LocalDateTime.now();
        domainEvents.add(new ClientTierChanged(this.id, oldTier, newTier));
    }

    public void softDelete() {
        this.deleted = true;
        this.updatedAt = LocalDateTime.now();
    }

    public void updateDetails(String name, BizNo bizNo, ClientType type, ClientTier tier,
                               String ceoName, String contactEmail, String contactPhone,
                               LocalDate contractStartDate, String notes) {
        validateCorporateBizNo(type, bizNo);

        boolean nameChanged = !this.name.equals(name);
        String oldName = this.name;
        boolean tierChanged = this.tier != tier;
        ClientTier oldTier = this.tier;

        this.name = name;
        this.bizNo = bizNo;
        this.type = type;
        this.tier = tier;
        this.ceoName = ceoName;
        this.contactEmail = contactEmail;
        this.contactPhone = contactPhone;
        this.contractStartDate = contractStartDate;
        this.notes = notes;
        this.updatedAt = LocalDateTime.now();

        if (nameChanged) {
            domainEvents.add(new ClientNameChanged(this.id, oldName, name));
        }
        if (tierChanged) {
            domainEvents.add(new ClientTierChanged(this.id, oldTier, tier));
        }
    }

    private static void validateCorporateBizNo(ClientType type, BizNo bizNo) {
        if (type == ClientType.CORPORATE && (bizNo == null || bizNo.value() == null || bizNo.value().isBlank())) {
            throw new IllegalArgumentException("Corporate clients must have a valid business registration number (bizNo)");
        }
    }

    public List<DomainEvent> getDomainEvents() {
        return List.copyOf(domainEvents);
    }

    public void clearDomainEvents() {
        domainEvents.clear();
    }

    // Getters
    public Long getId() { return id; }
    public String getName() { return name; }
    public BizNo getBizNo() { return bizNo; }
    public ClientType getType() { return type; }
    public ClientStatus getStatus() { return status; }
    public ClientTier getTier() { return tier; }
    public String getCeoName() { return ceoName; }
    public String getContactEmail() { return contactEmail; }
    public String getContactPhone() { return contactPhone; }
    public LocalDate getContractStartDate() { return contractStartDate; }
    public String getNotes() { return notes; }
    public boolean isDeleted() { return deleted; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public Long getVersion() { return version; }

    // Setters — used exclusively for hydration/reconstruction from persistence layer (JPA/JDBC).
    // Domain state changes should go through dedicated domain methods (e.g., changeName, changeStatus).
    public void setId(Long id) { this.id = id; }
    public void setName(String name) { this.name = name; }
    public void setBizNo(BizNo bizNo) { this.bizNo = bizNo; }
    public void setType(ClientType type) { this.type = type; }
    public void setStatus(ClientStatus status) { this.status = status; }
    public void setTier(ClientTier tier) { this.tier = tier; }
    public void setCeoName(String ceoName) { this.ceoName = ceoName; }
    public void setContactEmail(String contactEmail) { this.contactEmail = contactEmail; }
    public void setContactPhone(String contactPhone) { this.contactPhone = contactPhone; }
    public void setContractStartDate(LocalDate contractStartDate) { this.contractStartDate = contractStartDate; }
    public void setNotes(String notes) { this.notes = notes; }
    public void setDeleted(boolean deleted) { this.deleted = deleted; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
    public void setVersion(Long version) { this.version = version; }

    // Domain Events
    public record ClientDeactivated(Long clientId) implements DomainEvent {}
    public record ClientTierChanged(Long clientId, ClientTier oldTier, ClientTier newTier) implements DomainEvent {}
    public record ClientNameChanged(Long clientId, String oldName, String newName) implements DomainEvent {}
}
