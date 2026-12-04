import AdminData from "@/views/admin/Data";
import ProtectedRoute from "@/components/auth/ProtectedRoute";

export default function Page() {
  return (
    <ProtectedRoute roles={["admin"]} superAdmin>
      <AdminData />
    </ProtectedRoute>
  );
}
