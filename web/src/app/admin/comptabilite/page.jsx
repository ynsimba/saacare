import AdminAccounting from "@/views/admin/Accounting";
import ProtectedRoute from "@/components/auth/ProtectedRoute";

export default function Page() {
  return (
    <ProtectedRoute roles={["admin"]} superAdmin>
      <AdminAccounting />
    </ProtectedRoute>
  );
}
