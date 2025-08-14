import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '@/integrations/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Loader2, CheckSquare, ArrowLeft, Eye, EyeOff } from 'lucide-react'
import { toast } from '@/hooks/use-toast'

export default function ResetPassword() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [formData, setFormData] = useState({
    password: '',
    confirmPassword: '',
  })

  // Check if we have the required reset parameters
  const accessToken = searchParams.get('access_token') || searchParams.get('accessToken')
  const refreshToken = searchParams.get('refresh_token') || searchParams.get('refreshToken')
  const type = searchParams.get('type')
  
  // Also check for other possible Supabase parameter formats
  const hasResetParams = accessToken && refreshToken && (type === 'recovery' || type === 'reset')

  useEffect(() => {
    // Debug: Log what parameters we're receiving
    console.log('ResetPassword - URL Parameters:', {
      accessToken,
      refreshToken,
      type,
      hasResetParams,
      searchParams: Object.fromEntries(searchParams.entries())
    })

    // If no reset tokens, redirect to auth
    if (!hasResetParams) {
      console.log('Redirecting to auth - missing required parameters')
      navigate('/auth', { replace: true })
    } else {
      console.log('Reset parameters found, staying on reset page')
    }
  }, [accessToken, refreshToken, type, hasResetParams, navigate, searchParams])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (formData.password !== formData.confirmPassword) {
      toast({
        variant: "destructive",
        title: "Passwords don't match",
        description: "Please make sure both passwords are identical",
      })
      return
    }

    if (formData.password.length < 6) {
      toast({
        variant: "destructive",
        title: "Password too short",
        description: "Password must be at least 6 characters long",
      })
      return
    }

    setLoading(true)

    try {
      // Set the session with the reset tokens
      const { error: sessionError } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      })

      if (sessionError) {
        throw sessionError
      }

      // Update the password
      const { error: updateError } = await supabase.auth.updateUser({
        password: formData.password
      })

      if (updateError) {
        throw updateError
      }

      toast({
        title: "Password updated successfully! 🎉",
        description: "You can now sign in with your new password",
      })

      // Redirect to auth page after a short delay
      setTimeout(() => {
        navigate('/auth', { replace: true })
      }, 2000)

    } catch (error: any) {
      console.error('Password reset error:', error)
      toast({
        variant: "destructive",
        title: "Password reset failed",
        description: error.message || "Please try again or request a new reset link",
      })
    } finally {
      setLoading(false)
    }
  }

  // Show loading while checking tokens
  if (!hasResetParams) {
    return (
      <div className="min-h-screen bg-gradient-hero flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-hero flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* App branding */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-4">
            <CheckSquare className="h-8 w-8 text-white" />
            <h1 className="text-3xl font-bold text-white">To Do</h1>
          </div>
          <p className="text-white/80 text-lg">
            Reset your password
          </p>
        </div>

        <Card className="backdrop-blur-sm bg-white/95 border-white/20 shadow-xl">
          <CardHeader className="space-y-1">
            <CardTitle className="text-2xl text-center">
              Set New Password
            </CardTitle>
            <CardDescription className="text-center">
              Enter your new password below
            </CardDescription>
          </CardHeader>

          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password">New Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your new password"
                    value={formData.password}
                    onChange={(e) =>
                      setFormData({ ...formData, password: e.target.value })
                    }
                    required
                    className="h-11 pr-10"
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm New Password</Label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Confirm your new password"
                    value={formData.confirmPassword}
                    onChange={(e) =>
                      setFormData({ ...formData, confirmPassword: e.target.value })
                    }
                    required
                    className="h-11 pr-10"
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700"
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </CardContent>

            <CardFooter className="flex flex-col space-y-4">
              <Button
                type="submit"
                className="w-full h-11 bg-gradient-primary hover:opacity-90 font-medium"
                disabled={loading}
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : null}
                Update Password
              </Button>

              <button
                type="button"
                onClick={() => navigate('/auth')}
                className="flex items-center justify-center gap-2 text-primary hover:underline text-sm"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to sign in
              </button>
            </CardFooter>
          </form>
        </Card>
      </div>
    </div>
  )
}
