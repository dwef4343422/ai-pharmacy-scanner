import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Camera, Package, BarChart3, FileText, Settings, LogOut } from "lucide-react";
import { Link } from "wouter";
import { Loader2 } from "lucide-react";

export default function Home() {
  const { user, loading, isAuthenticated, logout } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <Card className="max-w-md w-full p-8 text-center">
          <div className="mb-6">
            <Camera className="w-12 h-12 text-blue-600 mx-auto mb-4" />
            <h1 className="text-3xl font-bold text-slate-900 mb-2">Pharmacy Scanner</h1>
            <p className="text-slate-600">AI-powered medicine inventory management</p>
          </div>

          <Button
            onClick={() => {
              const startLogin = (window as any).__manus_start_login;
              if (startLogin) startLogin();
            }}
            size="lg"
            className="w-full bg-blue-600 hover:bg-blue-700 text-white"
          >
            Sign In
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="w-6 h-6 text-blue-600" />
            <h1 className="text-2xl font-bold text-slate-900">Pharmacy Scanner</h1>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-600">{user?.name}</span>
            <Button
              onClick={() => logout()}
              variant="outline"
              size="sm"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Sign Out
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 py-12">
        {/* Welcome Section */}
        <div className="mb-12">
          <h2 className="text-3xl font-bold text-slate-900 mb-2">Welcome back, {user?.name?.split(' ')[0]}</h2>
          <p className="text-lg text-slate-600">Manage your pharmacy inventory with AI-powered scanning</p>
        </div>

        {/* Feature Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
          {/* Scanner Card */}
          <Link href="/scanner">
            <a className="block">
              <Card className="h-full p-6 hover:shadow-lg transition-shadow cursor-pointer border-l-4 border-l-blue-500">
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-blue-100 rounded-lg">
                    <Camera className="w-6 h-6 text-blue-600" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-slate-900 mb-1">Scanner</h3>
                    <p className="text-sm text-slate-600">Scan medicine packages with your camera</p>
                  </div>
                </div>
              </Card>
            </a>
          </Link>

          {/* Inventory Card */}
          <Link href="/inventory">
            <a className="block">
              <Card className="h-full p-6 hover:shadow-lg transition-shadow cursor-pointer border-l-4 border-l-green-500">
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-green-100 rounded-lg">
                    <Package className="w-6 h-6 text-green-600" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-slate-900 mb-1">Inventory</h3>
                    <p className="text-sm text-slate-600">View and manage stock levels</p>
                  </div>
                </div>
              </Card>
            </a>
          </Link>

          {/* Dashboard Card */}
          <Link href="/dashboard">
            <a className="block">
              <Card className="h-full p-6 hover:shadow-lg transition-shadow cursor-pointer border-l-4 border-l-purple-500">
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-purple-100 rounded-lg">
                    <BarChart3 className="w-6 h-6 text-purple-600" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-slate-900 mb-1">Dashboard</h3>
                    <p className="text-sm text-slate-600">Analytics and overview</p>
                  </div>
                </div>
              </Card>
            </a>
          </Link>

          {/* Reports Card */}
          <Link href="/reports">
            <a className="block">
              <Card className="h-full p-6 hover:shadow-lg transition-shadow cursor-pointer border-l-4 border-l-amber-500">
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-amber-100 rounded-lg">
                    <FileText className="w-6 h-6 text-amber-600" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-slate-900 mb-1">Reports</h3>
                    <p className="text-sm text-slate-600">Export data and analytics</p>
                  </div>
                </div>
              </Card>
            </a>
          </Link>

          {/* Settings Card */}
          <Card className="p-6 opacity-50 cursor-not-allowed border-l-4 border-l-slate-300">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-slate-100 rounded-lg">
                <Settings className="w-6 h-6 text-slate-600" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-slate-900 mb-1">Settings</h3>
                <p className="text-sm text-slate-600">Coming soon</p>
              </div>
            </div>
          </Card>
        </div>

        {/* Quick Stats */}
        <Card className="p-6 bg-gradient-to-r from-blue-50 to-indigo-50 border-l-4 border-l-blue-500">
          <h3 className="font-semibold text-slate-900 mb-4">Quick Stats</h3>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <p className="text-2xl font-bold text-blue-600">68</p>
              <p className="text-sm text-slate-600">Medicines in Database</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-blue-600">0</p>
              <p className="text-sm text-slate-600">Recent Scans</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-blue-600">0</p>
              <p className="text-sm text-slate-600">Low Stock Items</p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
