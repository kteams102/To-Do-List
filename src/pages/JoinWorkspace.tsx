import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/integrations/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft, Users, CheckCircle, XCircle, Clock, AlertTriangle } from 'lucide-react'
import { toast } from '@/hooks/use-toast'
import { DashboardLayout } from '@/components/DashboardLayout'

interface Workspace {
  id: string
  name: string
  description: string | null
  created_at: string
}

interface InviteLink {
  id: string
  workspace_id: string
  invite_code: string
  expires_at: string | null
  max_uses: number
  current_uses: number
  is_active: boolean
}

export default function JoinWorkspace() {
  const { inviteCode } = useParams<{ inviteCode: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [inviteLink, setInviteLink] = useState<InviteLink | null>(null)
  const [loading, setLoading] = useState(true)
  const [joining, setJoining] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (inviteCode) {
      validateInviteCode()
    }
  }, [inviteCode])

  const validateInviteCode = async () => {
    try {
      setLoading(true)
      
      // Fetch the invite link
      const { data: inviteData, error: inviteError } = await supabase
        .from('invite_links')
        .select('*')
        .eq('invite_code', inviteCode)
        .eq('is_active', true)

      if (inviteError) {
        setError('Failed to validate invite link')
        return
      }

      if (!inviteData || inviteData.length === 0) {
        setError('Invalid or expired invite link')
        return
      }

      const invite = inviteData[0]

      // Check if invite is expired
      if (invite.expires_at && new Date(invite.expires_at) < new Date()) {
        setError('This invite link has expired')
        return
      }

      // Check if invite has reached max uses
      if (invite.current_uses >= invite.max_uses) {
        setError('This invite link has reached its maximum number of uses')
        return
      }

      setInviteLink(invite)

      // Fetch workspace details
      const { data: workspaceData, error: workspaceError } = await supabase
        .from('workspaces')
        .select('*')
        .eq('id', invite.workspace_id)

      if (workspaceError) {
        setError('Failed to load workspace details')
        return
      }

      if (!workspaceData || workspaceData.length === 0) {
        setError('Workspace not found')
        return
      }

      const workspace = workspaceData[0]
      setWorkspace(workspace)

      // Check if user is already a member
      if (user) {
        const { data: memberData } = await supabase
          .from('workspace_members')
          .select('*')
          .eq('workspace_id', invite.workspace_id)
          .eq('user_id', user.id)

        if (memberData && memberData.length > 0) {
          setError('You are already a member of this workspace')
        }
      }
    } catch (error) {
      console.error('Error validating invite code:', error)
      setError('Failed to validate invite link')
    } finally {
      setLoading(false)
    }
  }

  const joinWorkspace = async () => {
    if (!user || !inviteLink || !workspace) return

    try {
      setJoining(true)

      // Add user to workspace members
      const { error: memberError } = await supabase
        .from('workspace_members')
        .insert({
          workspace_id: inviteLink.workspace_id,
          user_id: user.id,
          role: 'member'
        })

      if (memberError) throw memberError

      // Increment invite link usage
      const { error: updateError } = await supabase
        .from('invite_links')
        .update({ current_uses: inviteLink.current_uses + 1 })
        .eq('id', inviteLink.id)

      if (updateError) {
        console.error('Error updating invite link usage:', updateError)
      }

      toast({
        title: "Welcome to the workspace! 🎉",
        description: `You've successfully joined ${workspace.name}`,
      })

      // Navigate to the workspace
      navigate(`/workspace/${workspace.id}`)
    } catch (error: any) {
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
    return (
      <DashboardLayout>
        <div className="max-w-2xl mx-auto py-12">
          <div className="space-y-6">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        </div>
      </DashboardLayout>
    )
  }

  if (error) {
    return (
      <DashboardLayout>
        <div className="max-w-2xl mx-auto py-12">
          <div className="text-center space-y-6">
            <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center">
              <XCircle className="h-8 w-8 text-red-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-red-700 mb-2">Invalid Invite Link</h1>
              <p className="text-muted-foreground mb-6">{error}</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button onClick={() => navigate('/dashboard')}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Dashboard
              </Button>
              <Button variant="outline" onClick={() => window.location.reload()}>
                Try Again
              </Button>
            </div>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  if (!workspace || !inviteLink) {
    return (
      <DashboardLayout>
        <div className="max-w-2xl mx-auto py-12">
          <div className="text-center">
            <h1 className="text-2xl font-bold mb-4">Invite Link Not Found</h1>
            <Button onClick={() => navigate('/dashboard')}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Dashboard
            </Button>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto py-12">
        <div className="space-y-6">
          {/* Header */}
          <div className="text-center">
            <Button 
              variant="ghost" 
              onClick={() => navigate('/dashboard')}
              className="mb-4"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Dashboard
            </Button>
            <h1 className="text-3xl font-bold mb-2">Join Workspace</h1>
            <p className="text-muted-foreground">
              You've been invited to join a workspace
            </p>
          </div>

          {/* Workspace Info */}
          <Card>
            <CardHeader className="text-center">
              <div className="mx-auto w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mb-4">
                <Users className="h-8 w-8 text-blue-600" />
              </div>
              <CardTitle className="text-2xl">{workspace.name}</CardTitle>
              {workspace.description && (
                <CardDescription className="text-lg">
                  {workspace.description}
                </CardDescription>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-center">
                <div className="p-4 bg-gray-50 rounded-lg">
                  <p className="text-sm text-muted-foreground">Created</p>
                  <p className="font-medium">
                    {new Date(workspace.created_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="p-4 bg-gray-50 rounded-lg">
                  <p className="text-sm text-muted-foreground">Invite Code</p>
                  <p className="font-mono font-medium">{inviteLink.invite_code}</p>
                </div>
              </div>

              {/* Invite Link Details */}
              <div className="space-y-3">
                <h3 className="font-medium">Invite Link Details</h3>
                <div className="space-y-2">
                  <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <span className="text-sm text-muted-foreground">Status</span>
                    <Badge variant="secondary" className="flex items-center gap-1">
                      <CheckCircle className="h-3 w-3" />
                      Active
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <span className="text-sm text-muted-foreground">Uses</span>
                    <span className="font-medium">
                      {inviteLink.current_uses} / {inviteLink.max_uses}
                    </span>
                  </div>
                  {inviteLink.expires_at && (
                    <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <span className="text-sm text-muted-foreground">Expires</span>
                      <span className="font-medium flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {new Date(inviteLink.expires_at).toLocaleDateString()}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Join Button */}
              {user ? (
                <Button 
                  onClick={joinWorkspace} 
                  disabled={joining}
                  className="w-full h-12 text-lg"
                >
                  {joining ? (
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2" />
                  ) : (
                    <CheckCircle className="h-5 w-5 mr-2" />
                  )}
                  Join Workspace
                </Button>
              ) : (
                <div className="text-center space-y-3">
                  <AlertTriangle className="h-8 w-8 text-yellow-600 mx-auto" />
                  <p className="text-muted-foreground">
                    You need to be signed in to join this workspace
                  </p>
                  <Button onClick={() => navigate('/auth')}>
                    Sign In to Join
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  )
}
