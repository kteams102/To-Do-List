import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { supabase } from '@/integrations/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { PlusIcon, ArrowLeft, CheckCircle, Circle, Clock, Users, Share2, Copy, Trash2, Link } from 'lucide-react'
import { toast } from '@/hooks/use-toast'
import { DashboardLayout } from '@/components/DashboardLayout'

interface Task {
  id: string
  title: string
  description: string | null
  status: 'todo' | 'in-progress' | 'done'
  priority: 'low' | 'medium' | 'high'
  created_at: string
  due_date: string | null
}

interface Workspace {
  id: string
  name: string
  description: string | null
  created_by: string
  created_at: string
}

interface InviteLink {
  id: string
  invite_code: string
  expires_at: string | null
  max_uses: number
  current_uses: number
  is_active: boolean
  created_at: string
}

export default function Workspace() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [inviteLinks, setInviteLinks] = useState<InviteLink[]>([])
  const [loading, setLoading] = useState(true)
  const [creatingTask, setCreatingTask] = useState(false)
  const [showInviteSection, setShowInviteSection] = useState(false)
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    priority: 'medium' as const,
    due_date: ''
  })

  useEffect(() => {
    if (workspaceId && user) {
      fetchWorkspace()
      fetchTasks()
      fetchInviteLinks()
    }
  }, [workspaceId, user])

  const fetchWorkspace = async () => {
    try {
      const { data, error } = await supabase
        .from('workspaces')
        .select('*')
        .eq('id', workspaceId)
        .single()

      if (error) throw error
      setWorkspace(data)
    } catch (error) {
      console.error('Error fetching workspace:', error)
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to load workspace",
      })
    }
  }

  const fetchTasks = async () => {
    try {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: false })

      if (error) throw error
      setTasks(data || [])
    } catch (error) {
      console.error('Error fetching tasks:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchInviteLinks = async () => {
    try {
      const { data, error } = await supabase
        .from('invite_links')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('is_active', true)
        .order('created_at', { ascending: false })

      if (error) throw error
      setInviteLinks(data || [])
    } catch (error) {
      console.error('Error fetching invite links:', error)
    }
  }

  const createInviteLink = async () => {
    try {
      // Generate a unique invite code
      const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase()
      console.log('Generated invite code:', inviteCode)
      
      // Set expiration to 7 days from now
      const expiresAt = new Date()
      expiresAt.setDate(expiresAt.getDate() + 7)

      const inviteData = {
        workspace_id: workspaceId,
        created_by: user!.id,
        invite_code: inviteCode,
        expires_at: expiresAt.toISOString(),
        max_uses: 5, // Allow up to 5 people to join
        current_uses: 0,
        is_active: true
      }

      console.log('Creating invite link with data:', inviteData)

      const { data, error } = await supabase
        .from('invite_links')
        .insert(inviteData)
        .select()

      if (error) {
        console.error('Error creating invite link:', error)
        throw error
      }

      console.log('Invite link created successfully:', data)

      toast({
        title: "Invite link created!",
        description: "Share this link with others to invite them to your workspace",
      })

      fetchInviteLinks()
    } catch (error: any) {
      console.error('Error in createInviteLink:', error)
      toast({
        variant: "destructive",
        title: "Error creating invite link",
        description: error.message,
      })
    }
  }

  const copyInviteLink = async (inviteCode: string) => {
    // For local development, use localhost which is more reliable
    // Users on the same network can access via localhost if they're on the same machine
    // or via your actual local IP if they're on different machines
    const inviteUrl = `http://localhost:${window.location.port}/join/${inviteCode}`
    
    console.log('Generated invite URL:', inviteUrl)
    console.log('Note: For cross-device testing, manually replace "localhost" with your actual local IP address')
    
    try {
      await navigator.clipboard.writeText(inviteUrl)
      toast({
        title: "Link copied!",
        description: "Invite link copied to clipboard. For cross-device testing, replace 'localhost' with your actual IP address.",
        duration: 6000,
      })
    } catch (error) {
      // Fallback for older browsers
      const textArea = document.createElement('textarea')
      textArea.value = inviteUrl
      document.body.appendChild(textArea)
      textArea.select()
      document.execCommand('copy')
      document.body.removeChild(textArea)
      
      toast({
        title: "Link copied!",
        description: "Invite link copied to clipboard. For cross-device testing, replace 'localhost' with your actual IP address.",
        duration: 6000,
      })
    }
  }

  const deactivateInviteLink = async (inviteId: string) => {
    try {
      const { error } = await supabase
        .from('invite_links')
        .update({ is_active: false })
        .eq('id', inviteId)

      if (error) throw error

      toast({
        title: "Invite link deactivated",
        description: "This invite link is no longer active",
      })

      fetchInviteLinks()
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error deactivating invite link",
        description: error.message,
      })
    }
  }

  const createTask = async () => {
    if (!newTask.title.trim()) return

    try {
      setCreatingTask(true)
      const { error } = await supabase
        .from('tasks')
        .insert({
          title: newTask.title.trim(),
          description: newTask.description.trim() || null,
          priority: newTask.priority,
          due_date: newTask.due_date || null,
          workspace_id: workspaceId,
          created_by: user!.id,
          status: 'todo'
        })

      if (error) throw error

      toast({
        title: "Task created!",
        description: "Your new task has been added to the workspace",
      })

      // Reset form and refresh tasks
      setNewTask({ title: '', description: '', priority: 'medium', due_date: '' })
      fetchTasks()
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error creating task",
        description: error.message,
      })
    } finally {
      setCreatingTask(false)
    }
  }

  const updateTaskStatus = async (taskId: string, newStatus: Task['status']) => {
    try {
      const { error } = await supabase
        .from('tasks')
        .update({ status: newStatus })
        .eq('id', taskId)

      if (error) throw error

      // Update local state
      setTasks(tasks.map(task => 
        task.id === taskId ? { ...task, status: newStatus } : task
      ))

      toast({
        title: "Task updated",
        description: `Task marked as ${newStatus}`,
      })
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error updating task",
        description: error.message,
      })
    }
  }

  const getStatusIcon = (status: Task['status']) => {
    switch (status) {
      case 'done':
        return <CheckCircle className="h-4 w-4 text-green-600" />
      case 'in-progress':
        return <Clock className="h-4 w-4 text-yellow-600" />
      default:
        return <Circle className="h-4 w-4 text-gray-400" />
    }
  }

  const getPriorityColor = (priority: Task['priority']) => {
    switch (priority) {
      case 'high':
        return 'bg-red-100 text-red-800'
      case 'medium':
        return 'bg-yellow-100 text-yellow-800'
      default:
        return 'bg-green-100 text-green-800'
    }
  }

  const isWorkspaceOwner = workspace?.created_by === user?.id

  if (loading) {
    return (
      <DashboardLayout>
        <div className="space-y-6">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-32 w-full" />
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        </div>
      </DashboardLayout>
    )
  }

  if (!workspace) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <h2 className="text-2xl font-semibold mb-4">Workspace not found</h2>
          <Button onClick={() => navigate('/dashboard')}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <Button 
              variant="ghost" 
              onClick={() => navigate('/dashboard')}
              className="mb-2"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Dashboard
            </Button>
            <h1 className="text-3xl font-bold">{workspace.name}</h1>
            {workspace.description && (
              <p className="text-muted-foreground mt-2">{workspace.description}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary">
              <Users className="h-3 w-3 mr-1" />
              1 member
            </Badge>
            {isWorkspaceOwner && (
              <Button
                variant="outline"
                onClick={() => setShowInviteSection(!showInviteSection)}
                className="flex items-center gap-2"
              >
                <Share2 className="h-4 w-4" />
                {showInviteSection ? 'Hide Invites' : 'Invite Others'}
              </Button>
            )}
          </div>
        </div>

        {/* Invite Section */}
        {showInviteSection && isWorkspaceOwner && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Share2 className="h-5 w-5" />
                Invite Others
              </CardTitle>
              <CardDescription>
                Create invite links to share with your team members
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button onClick={createInviteLink} className="w-full">
                <PlusIcon className="h-4 w-4 mr-2" />
                Create New Invite Link
              </Button>

              {inviteLinks.length > 0 && (
                <div className="space-y-3">
                  <h4 className="font-medium">Active Invite Links</h4>
                  {inviteLinks.map((invite) => (
                    <div key={invite.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center gap-3">
                        <Link className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="font-mono text-sm">{invite.invite_code}</p>
                          <p className="text-xs text-muted-foreground">
                            {invite.current_uses}/{invite.max_uses} uses
                            {invite.expires_at && ` • Expires ${new Date(invite.expires_at).toLocaleDateString()}`}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => copyInviteLink(invite.invite_code)}
                        >
                          <Copy className="h-4 w-4 mr-1" />
                          Copy
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => deactivateInviteLink(invite.id)}
                          className="text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Create Task Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PlusIcon className="h-5 w-5" />
              Create New Task
            </CardTitle>
            <CardDescription>
              Add a new task to your workspace
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Task Title *</label>
                <Input
                  placeholder="Enter task title"
                  value={newTask.title}
                  onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Priority</label>
                <select
                  className="w-full p-2 border rounded-md"
                  value={newTask.priority}
                  onChange={(e) => setNewTask({ ...newTask, priority: e.target.value as any })}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Description</label>
              <Input
                placeholder="Enter task description (optional)"
                value={newTask.description}
                onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Due Date</label>
              <Input
                type="date"
                value={newTask.due_date}
                onChange={(e) => setNewTask({ ...newTask, due_date: e.target.value })}
              />
            </div>
            <Button 
              onClick={createTask} 
              disabled={creatingTask || !newTask.title.trim()}
              className="w-full"
            >
              {creatingTask ? (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
              ) : (
                <PlusIcon className="h-4 w-4 mr-2" />
              )}
              Create Task
            </Button>
          </CardContent>
        </Card>

        {/* Tasks List */}
        <div>
          <h2 className="text-xl font-semibold mb-4">Tasks ({tasks.length})</h2>
          
          {tasks.length === 0 ? (
            <Card className="text-center p-8">
              <div className="text-muted-foreground">
                <Circle className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <h3 className="text-lg font-semibold mb-2">No tasks yet</h3>
                <p>Create your first task to get started!</p>
              </div>
            </Card>
          ) : (
            <div className="space-y-3">
              {tasks.map((task) => (
                <Card key={task.id} className="hover:shadow-md transition-shadow">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3 flex-1">
                        <button
                          onClick={() => updateTaskStatus(
                            task.id, 
                            task.status === 'done' ? 'todo' : 'done'
                          )}
                          className="mt-1"
                        >
                          {getStatusIcon(task.status)}
                        </button>
                        <div className="flex-1">
                          <h3 className={`font-medium ${task.status === 'done' ? 'line-through text-muted-foreground' : ''}`}>
                            {task.title}
                          </h3>
                          {task.description && (
                            <p className="text-sm text-muted-foreground mt-1">
                              {task.description}
                            </p>
                          )}
                          <div className="flex items-center gap-2 mt-2">
                            <Badge className={getPriorityColor(task.priority)}>
                              {task.priority}
                            </Badge>
                            {task.due_date && (
                              <span className="text-xs text-muted-foreground">
                                Due: {new Date(task.due_date).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {task.status !== 'done' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => updateTaskStatus(
                              task.id, 
                              task.status === 'todo' ? 'in-progress' : 'todo'
                            )}
                          >
                            {task.status === 'todo' ? 'Start' : 'Pause'}
                          </Button>
                        )}
                      </div>
                    </div>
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
