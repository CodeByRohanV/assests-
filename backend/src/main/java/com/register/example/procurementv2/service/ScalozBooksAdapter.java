package com.register.example.procurementv2.service;

import com.register.example.entity.procurementv2.FinAccountingEvent;
import com.register.example.entity.procurementv2.FinProcurementSettings;

public interface ScalozBooksAdapter {
    BooksPostResult post(FinAccountingEvent event, FinProcurementSettings settings);

    record BooksPostResult(boolean success, String externalReference, String errorMessage) {
        public static BooksPostResult ok(String externalReference) {
            return new BooksPostResult(true, externalReference, null);
        }

        public static BooksPostResult fail(String errorMessage) {
            return new BooksPostResult(false, null, errorMessage);
        }
    }
}
