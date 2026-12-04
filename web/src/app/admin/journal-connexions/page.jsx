import AdminLoginJournal from "@/views/admin/LoginJournal";
import ProtectedRoute from "@/components/auth/ProtectedRoute";

export default function Page() {
  return (
    <ProtectedRoute roles={["admin"]} superAdmin>
      <AdminLoginJournal />
    </ProtectedRoute>
  );
}
