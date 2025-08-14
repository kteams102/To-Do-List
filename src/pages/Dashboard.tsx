import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/integrations/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { PlusIcon, Users, FolderOpen, UserPlus, X } from 'lucide-react'
import { toast } from '@/hooks/use-toast'
import { Navigate } from 'react-router-dom'
import { DashboardLayout } from '@/components/DashboardLayout'

interface Workspace {
  id: string
  name: string
  description: string | null
  created_at: string
  member_count: number
}

export default function Dashboard() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [workspacesLoading, setWorkspacesLoading] = useState(true)
  const [showJoinModal, setShowJoinModal] = useState(false)
  const [inviteCode, setInviteCode] = useState('')
  const [joining, setJoining] = useState(false)

  useEffect(() => {
    if (user && !loading) {
      fetchWorkspaces()
    }
  }, [user, loading])

  const fetchWorkspaces = async () => {
    if (!user) return

    try {
      // First, create the user profile if it doesn't exist
      const { error: profileError } = await supabase
        .from('profiles')
        .upsert({
          id: user.id,
          email: user.email!,
          full_name: user.user_metadata?.full_name || null,
        })

      if (profileError) {
        console.error('Error creating profile:', profileError)
      }

      // Fetch workspaces created by the user
      const { data, error } = await supabase
        .from('workspaces')
        .select(`
          id,
          name,
          description,
          created_at
        `)
        .eq('created_by', user.id)

      if (error) {
        console.error('Error fetching workspaces:', error)
        toast({
          variant: "destructive",
          title: "Error loading workspaces",
          description: error.message,
        })
        return
      }

      // Get member counts separately for each workspace
      const workspacesWithCounts = await Promise.all(
        (data || []).map(async (workspace) => {
          try {
            const { count, error: countError } = await supabase
              .from('workspace_members')
              .select('*', { count: 'exact', head: true })
              .eq('workspace_id', workspace.id)

            return {
              ...workspace,
              member_count: countError ? 1 : (count || 1),
            }
          } catch (countError) {
            console.error('Error counting members for workspace:', workspace.id, countError)
            return {
              ...workspace,
              member_count: 1,
            }
          }
        })
      )

      setWorkspaces(workspacesWithCounts)
    } catch (error) {
      console.error('Error fetching workspaces:', error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to load workspaces",
      })
    } finally {
      setWorkspacesLoading(false)
    }
  }

  const createWorkspace = async () => {
    if (!user) return

    const workspaceName = prompt('Enter workspace name:')
    if (!workspaceName?.trim()) return

    try {
      // Create workspace
      const { data: workspace, error: workspaceError } = await supabase
        .from('workspaces')
        .insert({
          name: workspaceName.trim(),
          created_by: user.id,
        })
        .select()
        .single()

      if (workspaceError) throw workspaceError

      // Add creator as owner
      const { error: memberError } = await supabase
        .from('workspace_members')
        .insert({
          workspace_id: workspace.id,
          user_id: user.id,
          role: 'owner',
        })

      if (memberError) throw memberError

      toast({
        title: "Workspace created!",
        description: `${workspaceName} has been created successfully`,
      })

      fetchWorkspaces()
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error creating workspace",
        description: error.message,
      })
    }
  }

  const joinWorkspace = async () => {
    if (!inviteCode.trim()) return

    try {
      setJoining(true)
      const trimmedCode = inviteCode.trim().toUpperCase()
      console.log('Attempting to join with invite code:', trimmedCode)

      // Validate the invite code
      const { data: inviteData, error: inviteError } = await supabase
        .from('invite_links')
        .select('*')
        .eq('invite_code', trimmedCode)
        .eq('is_active', true)

      console.log('Invite validation result:', { inviteData, inviteError })

      if (inviteError) {
        console.error('Supabase error:', inviteError)
        toast({
          variant: "destructive",
          title: "Error",
          description: "Failed to validate invite code",
        })
        return
      }

      if (!inviteData || inviteData.length === 0) {
        console.log('No invite data found for code:', trimmedCode)
        toast({
          variant: "destructive",
          title: "Invalid invite code",
          description: "The invite code you entered is not valid or has expired",
        })
        return
      }

      const invite = inviteData[0]
      console.log('Found invite:', invite)

      // Check if invite is expired
      if (invite.expires_at && new Date(invite.expires_at) < new Date()) {
        console.log('Invite expired:', invite.expires_at)
        toast({
          variant: "destructive",
          title: "Expired invite",
          description: "This invite link has expired",
        })
        return
      }

      // Check if invite has reached max uses
      if (invite.current_uses >= invite.max_uses) {
        console.log('Invite usage limit reached:', invite.current_uses, '/', invite.max_uses)
        toast({
          variant: "destructive",
          title: "Invite limit reached",
          description: "This invite link has reached its maximum number of uses",
        })
        return
      }

      // Check if user is already a member
      const { data: memberData } = await supabase
        .from('workspace_members')
        .select('*')
        .eq('workspace_id', invite.workspace_id)
        .eq('user_id', user!.id)

      console.log('Member check result:', memberData)

      if (memberData && memberData.length > 0) {
        console.log('User already a member')
        toast({
          variant: "destructive",
          title: "Already a member",
          description: "You are already a member of this workspace",
        })
        return
      }

      console.log('Adding user to workspace...')

      // Add user to workspace members
      const { error: memberError } = await supabase
        .from('workspace_members')
        .insert({
          workspace_id: invite.workspace_id,
          user_id: user!.id,
          role: 'member'
        })

      if (memberError) {
        console.error('Error adding member:', memberError)
        throw memberError
      }

      // Increment invite link usage
      const { error: updateError } = await supabase
        .from('invite_links')
        .update({ current_uses: invite.current_uses + 1 })
        .eq('id', invite.id)

      if (updateError) {
        console.error('Error updating invite link usage:', updateError)
      }

      toast({
        title: "Welcome to the workspace! 🎉",
        description: "You've successfully joined the workspace",
      })

      // Close modal and refresh workspaces
      setShowJoinModal(false)
      setInviteCode('')
      fetchWorkspaces()
    } catch (error: any) {
      console.error('Error in joinWorkspace:', error)
      toast({
        variant: "destructive",
        title: "Error joining workspace",
        description: error.message,
      })
    } finally {
      setJoining(false)
    }
  }

  if (loading) {
    return <div>Loading...</div>
  }

  if (!user) {
    return <Navigate to="/auth" replace />
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground mt-2">
            Manage your workspaces and collaborate with your team
          </p>
        </div>

        {/* Action buttons */}
        <div className="flex flex-col sm:flex-row gap-4">
          <Button onClick={createWorkspace} className="bg-gradient-primary hover:opacity-90">
            <PlusIcon className="h-4 w-4 mr-2" />
            Create Workspace
          </Button>
          <Button variant="outline" onClick={() => setShowJoinModal(true)}>
            <UserPlus className="h-4 w-4 mr-2" />
            Join via Invite Link
          </Button>
        </div>

        {/* Join Modal */}
        {showJoinModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold">Join Workspace</h2>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowJoinModal(false)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Enter Invite Code
                  </label>
                  <Input
                    placeholder="e.g., ABC123"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    className="font-mono"
                  />
                </div>
                
                <div className="flex gap-3">
                  <Button
                    onClick={joinWorkspace}
                    disabled={joining || !inviteCode.trim()}
                    className="flex-1"
                  >
                    {joining ? (
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                    ) : (
                      <UserPlus className="h-4 w-4 mr-2" />
                    )}
                    Join Workspace
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setShowJoinModal(false)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Workspaces grid */}
        <div>
          <h2 className="text-xl font-semibold mb-4">Your Workspaces</h2>
          
          {workspacesLoading ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[...Array(3)].map((_, i) => (
                <Card key={i}>
                  <CardHeader>
                    <Skeleton className="h-6 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                  </CardHeader>
                  <CardContent>
                    <Skeleton className="h-4 w-full" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : workspaces.length === 0 ? (
            <Card className="text-center p-8">
              <FolderOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No workspaces yet</h3>
              <p className="text-muted-foreground mb-4">
                Create your first workspace to start collaborating with your team
              </p>
              <Button onClick={createWorkspace} className="bg-gradient-primary hover:opacity-90">
                <PlusIcon className="h-4 w-4 mr-2" />
                Create Your First Workspace
              </Button>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {workspaces.map((workspace) => (
                <Card
                  key={workspace.id}
                  className="hover:shadow-md transition-shadow cursor-pointer bg-gradient-card"
                  onClick={() => navigate(`/workspace/${workspace.id}`)}
                >
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span className="truncate">{workspace.name}</span>
                      <Badge variant="secondary" className="ml-2">
                        <Users className="h-3 w-3 mr-1" />
                        {workspace.member_count}
                      </Badge>
                    </CardTitle>
                    {workspace.description && (
                      <CardDescription className="line-clamp-2">
                        {workspace.description}
                      </CardDescription>
                    )}
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">
                      Created {new Date(workspace.created_at).toLocaleDateString()}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}