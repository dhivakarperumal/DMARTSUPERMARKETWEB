import { useState, useEffect } from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";
import Header from "./Header";
import { AdminDialogProvider } from "./AdminDialogContext";
import "./admin.css";

const AdminLayout = () => {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [isLargeScreen, setIsLargeScreen] = useState(
        window.innerWidth >= 1024
    );

    useEffect(() => {
        const handleResize = () => {
            const isLg = window.innerWidth >= 1024;
            setIsLargeScreen(isLg);
            if (isLg) setSidebarOpen(false);
        };

        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    return (
        <AdminDialogProvider>
        <div className="admin-root flex min-h-screen bg-gray-50 text-slate-900">

            {/* Sidebar */}
            <Sidebar
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
                collapsed={sidebarCollapsed}
                onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
            />

            {/* Main Content */}
            <div
                className={`
          flex flex-col flex-1 min-w-0 min-h-screen
          transition-all duration-300 ease-in-out
          ${isLargeScreen ? (sidebarCollapsed ? "lg:ml-20" : "lg:ml-76") : ""}
        `}
            >
                {/* Header */}
                <Header onMenuClick={() => setSidebarOpen(true)} />

                {/* Page Content */}
                <main className="flex-1 p-2 sm:p-2 lg:p-2 overflow-y-auto">
                    <div className="glass-container">
                        <Outlet />
                    </div>
                </main>

                {/* Footer */}
                <footer className="text-center py-4 mt-10 text-sm text-gray-500">
                    © {new Date().getFullYear()} Q-Techx Solutions. All rights reserved.
                </footer>

            </div>
        </div>
        </AdminDialogProvider>
    );
};

export default AdminLayout;
