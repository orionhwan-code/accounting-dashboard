import LoginGate from "@/components/LoginGate";
import Dashboard from "@/components/Dashboard";

export default function Page() {
  return (
    <LoginGate>
      <Dashboard />
    </LoginGate>
  );
}
