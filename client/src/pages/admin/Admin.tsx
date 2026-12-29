import { useState, useEffect } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Users, FileText, Download, Crown, Shield, AlertCircle } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useLocation } from "wouter";

interface AdminStats {
  users: {
    total: number;
    free: number;
    pro: number;
    recent: Array<{
      id: string;
      email: string;
      displayName: string;
      subscriptionTier: string;
      createdAt: string;
    }>;
  };
  documents: {
    total: number;
  };
  exports: {
    total: number;
  };
}

export default function Admin() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const response = await fetch("/api/admin/stats", {
        credentials: "include",
      });

      if (response.status === 403) {
        setError("Access denied. Admin privileges required.");
        setLoading(false);
        return;
      }

      if (!response.ok) {
        throw new Error("Failed to fetch stats");
      }

      const data = await response.json();
      setStats(data);
      setError(null);
    } catch (err) {
      console.error("Error fetching admin stats:", err);
      setError("Failed to load admin dashboard");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-background font-sans">
        <Navbar />
        <main className="flex-1 flex items-center justify-center">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full"></div>
        </main>
        <Footer />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col bg-background font-sans">
        <Navbar />
        <main className="flex-1 container mx-auto px-4 py-16">
          <Card className="max-w-2xl mx-auto border-red-500/30 bg-red-500/5">
            <CardContent className="p-8 text-center">
              <AlertCircle className="h-12 w-12 text-red-600 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-red-900 dark:text-red-100 mb-2">
                Access Denied
              </h2>
              <p className="text-red-700 dark:text-red-300 mb-6">{error}</p>
              <Button onClick={() => setLocation("/dashboard")}>
                Go to Dashboard
              </Button>
            </CardContent>
          </Card>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background font-sans">
      <Navbar />
      
      <main className="flex-1 container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <Shield className="h-8 w-8 text-primary" />
              <h1 className="text-3xl font-serif font-bold text-primary">Admin Dashboard</h1>
            </div>
            <p className="text-muted-foreground">
              System overview and user management
            </p>
          </div>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Users</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.users.total || 0}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {stats?.users.free || 0} free, {stats?.users.pro || 0} pro
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pro Users</CardTitle>
              <Crown className="h-4 w-4 text-amber-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.users.pro || 0}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {stats?.users.total ? Math.round((stats.users.pro / stats.users.total) * 100) : 0}% conversion
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Tracked Documents</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.documents.total || 0}</div>
              <p className="text-xs text-muted-foreground mt-1">
                All time
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Exports</CardTitle>
              <Download className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.exports.total || 0}</div>
              <p className="text-xs text-muted-foreground mt-1">
                All time
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Recent Users */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Users</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {stats?.users.recent.map((recentUser) => (
                <div key={recentUser.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center gap-4">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <Users className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">{recentUser.displayName || recentUser.email}</p>
                      <p className="text-sm text-muted-foreground">{recentUser.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={recentUser.subscriptionTier === "pro" ? "default" : "secondary"}>
                      {recentUser.subscriptionTier === "pro" ? (
                        <><Crown className="h-3 w-3 mr-1" /> Pro</>
                      ) : (
                        "Free"
                      )}
                    </Badge>
                    <span className="text-sm text-muted-foreground">
                      {new Date(recentUser.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Admin Actions */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle>Admin Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Button variant="outline" className="justify-start" disabled>
                <Users className="h-4 w-4 mr-2" />
                Manage Users (Coming Soon)
              </Button>
              <Button variant="outline" className="justify-start" disabled>
                <FileText className="h-4 w-4 mr-2" />
                View All Documents (Coming Soon)
              </Button>
              <Button variant="outline" className="justify-start" disabled>
                <Download className="h-4 w-4 mr-2" />
                Export Reports (Coming Soon)
              </Button>
              <Button variant="outline" className="justify-start" disabled>
                <Shield className="h-4 w-4 mr-2" />
                System Settings (Coming Soon)
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Info Box */}
        <div className="mt-8 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg p-6">
          <h3 className="font-semibold text-blue-900 dark:text-blue-100 mb-2">
            Admin Dashboard - Production Ready
          </h3>
          <p className="text-sm text-blue-800 dark:text-blue-200">
            This admin dashboard provides basic oversight of your ClientDocs platform. For production deployment:
          </p>
          <ul className="list-disc pl-6 mt-2 text-sm text-blue-800 dark:text-blue-200 space-y-1">
            <li>Ensure only trusted users have admin role in the database</li>
            <li>Set up monitoring and alerting for system health</li>
            <li>Regularly review user activity and subscription metrics</li>
            <li>Consider implementing audit logs for admin actions</li>
          </ul>
        </div>
      </main>

      <Footer />
    </div>
  );
}
