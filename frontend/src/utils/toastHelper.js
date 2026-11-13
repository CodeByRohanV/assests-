import React from 'react';
import { createRoot } from 'react-dom/client';
import ToastNotification from '../components/ToastNotification';

let toastRoot = null;
let toastContainer = null;

/**
 * Automatically detects whether a message is an error, warning, or success
 * based on message contents and prefix icons.
 */
export const detectMessageType = (message) => {
    if (!message) return 'success';
    const str = String(message).toLowerCase();

    // Explicit error phrases (take precedence over casual success words)
    const isExplicitError = str.includes('not assigned') ||
                            str.includes('already been completed by another') ||
                            str.includes('completed by another') ||
                            str.includes('claimed by another') ||
                            str.includes('not the assigned approver') ||
                            str.includes('not eligible') ||
                            str.startsWith('❌') || 
                            str.includes('failed to') || 
                            str.includes('error ') || 
                            str.includes('is required') || 
                            str.includes('cannot be');
    if (isExplicitError) return 'error';

    // Check for explicit error / validation indicators
    const isError = str.includes('❌') || 
                    str.includes('error') || 
                    str.includes('failed') || 
                    str.includes('failure') || 
                    str.includes('invalid') || 
                    str.includes('required') || 
                    str.includes('must be') || 
                    str.includes('cannot') || 
                    str.includes('unable') || 
                    str.includes('denied') || 
                    str.includes('forbidden') || 
                    str.includes('unauthorized') || 
                    str.includes('not found') || 
                    str.includes('incorrect') || 
                    str.includes('exceed') || 
                    str.includes('please select') || 
                    str.includes('please enter') || 
                    str.includes('please fill') || 
                    str.includes('please provide') || 
                    str.includes('please upload') || 
                    str.includes('already exists');

    // Check for explicit success indicators
    const isSuccess = str.includes('✅') || 
                      str.includes('success') || 
                      str.includes('successfully') || 
                      str.includes('saved') || 
                      str.includes('submitted') || 
                      str.includes('approved') || 
                      str.includes('completed') || 
                      str.includes('released') || 
                      str.includes('resent') || 
                      str.includes('sent') || 
                      str.includes('updated');

    if (isError && !isSuccess) {
        return 'error';
    }

    if (str.includes('⚠️') || str.includes('warning')) {
        return 'info';
    }

    return isError ? 'error' : 'success';
};

export const showToast = (message, type) => {
    const resolvedType = type || detectMessageType(message);

    if (!toastContainer) {
        toastContainer = document.createElement('div');
        toastContainer.id = 'global-toast-container';
        document.body.appendChild(toastContainer);
        toastRoot = createRoot(toastContainer);
    }

    toastRoot.render(
        <ToastNotification
            isOpen={true}
            message={message}
            type={resolvedType}
            onClose={() => {
                if (toastRoot) toastRoot.render(<></>);
            }}
        />
    );

    setTimeout(() => {
        if (toastRoot) toastRoot.render(<></>);
    }, 4500);
};

export const patchAlert = () => {
    window.alert = (msg, overrideType) => {
        const type = overrideType || detectMessageType(msg);
        showToast(msg, type);
    };
};
