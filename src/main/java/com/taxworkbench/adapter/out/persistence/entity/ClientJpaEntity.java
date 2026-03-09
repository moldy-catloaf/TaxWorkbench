package com.taxworkbench.adapter.out.persistence.entity;

import jakarta.persistence.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "client")
@EntityListeners(AuditingEntityListener.class)
public class ClientJpaEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(name = "biz_no", length = 12)
    private String bizNo;

    @Column(nullable = false, length = 20)
    @Enumerated(EnumType.STRING)
    private com.taxworkbench.domain.client.ClientType type;

    @Column(nullable = false, length = 20)
    @Enumerated(EnumType.STRING)
    private com.taxworkbench.domain.client.ClientStatus status;

    @Column(nullable = false, length = 20)
    @Enumerated(EnumType.STRING)
    private com.taxworkbench.domain.client.ClientTier tier;

    @Column(name = "ceo_name", length = 100)
    private String ceoName;

    @Column(name = "contact_email", length = 200)
    private String contactEmail;

    @Column(name = "contact_phone", length = 50)
    private String contactPhone;

    @Column(name = "contract_start_date")
    private LocalDate contractStartDate;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(nullable = false)
    private boolean deleted = false;

    @CreatedDate
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @LastModifiedDate
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Version
    private Long version;

    // Getters and Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getBizNo() { return bizNo; }
    public void setBizNo(String bizNo) { this.bizNo = bizNo; }
    public com.taxworkbench.domain.client.ClientType getType() { return type; }
    public void setType(com.taxworkbench.domain.client.ClientType type) { this.type = type; }
    public com.taxworkbench.domain.client.ClientStatus getStatus() { return status; }
    public void setStatus(com.taxworkbench.domain.client.ClientStatus status) { this.status = status; }
    public com.taxworkbench.domain.client.ClientTier getTier() { return tier; }
    public void setTier(com.taxworkbench.domain.client.ClientTier tier) { this.tier = tier; }
    public String getCeoName() { return ceoName; }
    public void setCeoName(String ceoName) { this.ceoName = ceoName; }
    public String getContactEmail() { return contactEmail; }
    public void setContactEmail(String contactEmail) { this.contactEmail = contactEmail; }
    public String getContactPhone() { return contactPhone; }
    public void setContactPhone(String contactPhone) { this.contactPhone = contactPhone; }
    public LocalDate getContractStartDate() { return contractStartDate; }
    public void setContractStartDate(LocalDate contractStartDate) { this.contractStartDate = contractStartDate; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public boolean isDeleted() { return deleted; }
    public void setDeleted(boolean deleted) { this.deleted = deleted; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
    public Long getVersion() { return version; }
    public void setVersion(Long version) { this.version = version; }
}
