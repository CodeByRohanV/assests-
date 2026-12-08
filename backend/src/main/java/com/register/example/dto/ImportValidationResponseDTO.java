package com.register.example.dto;

import lombok.Getter;
import lombok.Setter;
import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
public class ImportValidationResponseDTO {
    private int totalRows = 0;
    private int validRows = 0;
    private int warningRows = 0;
    private int errorRows = 0;
    private int willCreateCount = 0;
    private int willUpdateCount = 0;
    private boolean canProceed = false;
    private List<ImportRowValidationDTO> rowValidations = new ArrayList<>();

    public ImportValidationResponseDTO() {}
}
