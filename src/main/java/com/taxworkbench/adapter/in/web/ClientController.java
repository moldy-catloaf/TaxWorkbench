package com.taxworkbench.adapter.in.web;

import com.taxworkbench.adapter.in.web.dto.ClientRequest;
import com.taxworkbench.adapter.in.web.dto.ClientResponse;
import com.taxworkbench.adapter.in.web.dto.StatusChangeRequest;
import com.taxworkbench.adapter.in.web.shared.ETagUtil;
import com.taxworkbench.application.port.in.ManageClientUseCase;
import com.taxworkbench.application.port.in.ManageClientUseCase.*;
import com.taxworkbench.domain.client.Client;
import com.taxworkbench.domain.client.ClientStatus;
import com.taxworkbench.domain.client.ClientTier;
import com.taxworkbench.domain.client.ClientType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Validated
@RestController
@RequestMapping("/clients")
public class ClientController {

    private final ManageClientUseCase clientUseCase;

    public ClientController(ManageClientUseCase clientUseCase) {
        this.clientUseCase = clientUseCase;
    }

    @GetMapping
    public ResponseEntity<List<ClientResponse>> getAllClients(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "100") @Max(value = 100, message = "size는 최대 100입니다") int size) {
        long totalCount = clientUseCase.getClientCount();
        List<ClientResponse> paged = clientUseCase.getAllClients(page, size).stream()
                .map(ClientResponse::from).toList();
        return ResponseEntity.ok()
                .header("X-Total-Count", String.valueOf(totalCount))
                .body(paged);
    }

    @PostMapping
    public ResponseEntity<ClientResponse> createClient(@Valid @RequestBody ClientRequest request) {
        var command = new CreateClientCommand(
                request.name(),
                ClientType.valueOf(request.type()),
                ClientTier.valueOf(request.tier()),
                request.bizNo(),
                request.ceoName(),
                request.contactEmail(),
                request.contactPhone(),
                request.contractStartDate(),
                request.notes()
        );
        Client created = clientUseCase.createClient(command);
        return ResponseEntity.status(201)
                .eTag("\"" + created.getVersion() + "\"")
                .body(ClientResponse.from(created));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ClientResponse> getClient(@PathVariable Long id) {
        Client client = clientUseCase.getClient(id);
        return ResponseEntity.ok()
                .eTag("\"" + client.getVersion() + "\"")
                .body(ClientResponse.from(client));
    }

    @PatchMapping("/{id}")
    public ResponseEntity<ClientResponse> updateClient(
            @PathVariable Long id,
            @RequestHeader(value = "If-Match", required = false) String ifMatch,
            @Valid @RequestBody ClientRequest request) {

        Long expectedVersion = parseETag(ifMatch);
        var command = new UpdateClientCommand(
                request.name(),
                ClientType.valueOf(request.type()),
                ClientTier.valueOf(request.tier()),
                request.bizNo(),
                request.ceoName(),
                request.contactEmail(),
                request.contactPhone(),
                request.contractStartDate(),
                request.notes()
        );
        Client updated = clientUseCase.updateClient(id, expectedVersion, command);
        return ResponseEntity.ok()
                .eTag("\"" + updated.getVersion() + "\"")
                .body(ClientResponse.from(updated));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<ClientResponse> changeStatus(
            @PathVariable Long id,
            @RequestHeader(value = "If-Match", required = false) String ifMatch,
            @Valid @RequestBody StatusChangeRequest request) {

        Long expectedVersion = parseETag(ifMatch);
        ClientStatus newStatus = ClientStatus.valueOf(request.status());
        Client updated = clientUseCase.changeClientStatus(id, expectedVersion, newStatus);
        return ResponseEntity.ok()
                .eTag("\"" + updated.getVersion() + "\"")
                .body(ClientResponse.from(updated));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteClient(@PathVariable Long id) {
        DeleteClientResult result = clientUseCase.deleteClient(id);
        if (!result.success()) {
            return ResponseEntity.status(409).body(result);
        }
        return ResponseEntity.noContent().build();
    }

    private Long parseETag(String ifMatch) {
        return ETagUtil.parseETag(ifMatch);
    }
}
