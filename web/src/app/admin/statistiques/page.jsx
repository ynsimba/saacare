import AdminStatistics from "@/views/admin/Statistics";
import ProtectedRoute from "@/components/auth/ProtectedRoute";

export default function Page() {
  return (
    <ProtectedRoute roles={["admin"]} superAdmin>
      <AdminStatistics />
    </ProtectedRoute>
  );
}
