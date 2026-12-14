import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FiAlertCircle, FiCheckCircle, FiInfo, FiTrash2, FiX } from "react-icons/fi";

const AdminDialogContext = createContext({
    confirm: async () => false,
    alert: async () => {},
});

const VARIANT_STYLES = {
    danger: {
        iconBg: "bg-red-50 text-red-600",
        buttonBg: "bg-red-600 hover:bg-red-700 shadow-red-100",
        Icon: FiTrash2,
    },
    primary: {
        iconBg: "bg-emerald-50 text-[#1b7f29]",
        buttonBg: "bg-[#1b7f29] hover:bg-[#166321] shadow-emerald-100",
        Icon: FiAlertCircle,
    },
    success: {
        iconBg: "bg-emerald-50 text-[#1b7f29]",
        buttonBg: "bg-[#1b7f29] hover:bg-[#166321] shadow-emerald-100",
        Icon: FiCheckCircle,
    },
    error: {
        iconBg: "bg-red-50 text-red-600",
        buttonBg: "bg-red-600 hover:bg-red-700 shadow-red-100",
        Icon: FiAlertCircle,
    },
    info: {
        iconBg: "bg-blue-50 text-blue-600",
        buttonBg: "bg-blue-600 hover:bg-blue-700 shadow-blue-100",
        Icon: FiInfo,
    },
};

/**
 * Provides promise-based custom confirmation and alert popups across all admin pages.
 */
export const AdminDialogProvider = ({ children }) => {
    const [dialog, setDialog] = useState(null);
    const resolverRef = useRef(null);

    const closeWith = useCallback((result) => {
        const resolve = resolverRef.current;
        resolverRef.current = null;
        setDialog(null);
        if (resolve) resolve(result);
    }, []);

    const confirm = useCallback((options) => {
        const opts = typeof options === "string" ? { message: options } : (options || {});
        if (resolverRef.current) {
            resolverRef.current(false);
            resolverRef.current = null;
        }
        return new Promise((resolve) => {
            resolverRef.current = resolve;
            setDialog({
                mode: "confirm",
                title: opts.title || "Confirm Action",
                message: opts.message || "Are you sure you want to continue?",
                confirmText: opts.confirmText || "Confirm",
                cancelText: opts.cancelText || "Cancel",
                variant: opts.variant || "danger",
            });
        });
    }, []);

    const alert = useCallback((options) => {
        const opts = typeof options === "string" ? { message: options } : (options || {});
        if (resolverRef.current) {
            resolverRef.current();
            resolverRef.current = null;
        }
        return new Promise((resolve) => {
            resolverRef.current = resolve;
            setDialog({
                mode: "alert",
                title: opts.title || (opts.variant === "error" ? "Error" : opts.variant === "success" ? "Success" : "Notice"),
                message: opts.message || "",
                confirmText: opts.buttonText || "OK",
                variant: opts.variant || "info",
            });
        });
    }, []);

    useEffect(() => {
        if (!dialog) return undefined;
        const onKeyDown = (e) => {
            if (e.key === "Escape") {
                closeWith(dialog.mode === "confirm" ? false : undefined);
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [dialog, closeWith]);

    const style = dialog ? (VARIANT_STYLES[dialog.variant] || VARIANT_STYLES.info) : null;
    const Icon = style?.Icon;

    return (
        <AdminDialogContext.Provider value={{ confirm, alert }}>
            {children}
            {dialog && createPortal(
                <div
                    className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
                    onClick={() => closeWith(dialog.mode === "confirm" ? false : undefined)}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="admin-dialog-title"
                        className="w-full max-w-md rounded-3xl border border-gray-100 bg-white p-6 shadow-2xl sm:p-7 animate-in fade-in zoom-in-95 duration-200"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${style.iconBg}`}>
                                    {Icon && <Icon size={22} />}
                                </div>
                                <div>
                                    <h3 id="admin-dialog-title" className="text-lg font-black text-slate-800">
                                        {dialog.title}
                                    </h3>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => closeWith(dialog.mode === "confirm" ? false : undefined)}
                                aria-label="Close popup"
                                className="rounded-xl p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-slate-700"
                            >
                                <FiX size={18} />
                            </button>
                        </div>

                        <p className="mt-4 text-sm font-medium leading-6 text-slate-600">
                            {dialog.message}
                        </p>

                        <div className="mt-6 flex items-center justify-end gap-3">
                            {dialog.mode === "confirm" && (
                                <button
                                    type="button"
                                    onClick={() => closeWith(false)}
                                    className="flex-1 rounded-2xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-600 transition hover:bg-gray-50"
                                >
                                    {dialog.cancelText}
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => closeWith(dialog.mode === "confirm" ? true : undefined)}
                                className={`flex-1 rounded-2xl px-4 py-2.5 text-sm font-bold text-white shadow-lg transition ${style.buttonBg}`}
                            >
                                {dialog.confirmText}
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </AdminDialogContext.Provider>
    );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAdminDialog = () => useContext(AdminDialogContext);
