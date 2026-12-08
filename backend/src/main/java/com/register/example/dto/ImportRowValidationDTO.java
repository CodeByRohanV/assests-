package com.register.example.dto;

import lombok.Getter;
import lombok.Setter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Getter
@Setter
public class ImportRowValidationDTO {
    private int rowNumber;
    private String status = "VALID"; // VALID, WARNING, ERROR
    private List<String> errors = new ArrayList<>();
    private List<String> warnings = new ArrayList<>();
    private boolean willUpdate = false;
    private String existingAssetTag;
    private String existingAssetModel;
    private Map<String, String> mappedData = new HashMap<>();

    public ImportRowValidationDTO() {}

    public ImportRowValidationDTO(int rowNumber) {
        this.rowNumber = rowNumber;
    }
}
