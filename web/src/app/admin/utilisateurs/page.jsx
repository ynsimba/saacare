import AdminUsers from "@/views/admin/Users";
import ProtectedRoute from "@/components/auth/ProtectedRoute";

export default function Page() {
  return (
    <ProtectedRoute roles={["admin"]} superAdmin>
      <AdminUsers />
    </ProtectedRoute>
  );
}
