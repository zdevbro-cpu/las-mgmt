import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

// 비밀번호 재설정 메일 링크로 들어왔을 때 새 비밀번호를 정하는 화면
// (supabase-js v1: 링크의 #access_token 으로 세션이 만들어진 뒤 auth.update 로 변경)
export default function ResetPassword() {
  const navigate = useNavigate()
  const [hasSession, setHasSession] = useState(!!supabase.auth.session())
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    // 링크 주소에서 세션을 읽는 작업이 화면보다 늦게 끝날 수 있어서 이벤트로도 확인
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) setHasSession(true)
    })
    return () => listener?.unsubscribe()
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (newPassword.length < 8) {
      alert('비밀번호는 8자 이상이어야 합니다.')
      return
    }
    if (newPassword !== confirmPassword) {
      alert('새 비밀번호가 일치하지 않습니다.')
      return
    }

    setLoading(true)
    try {
      const { error } = await supabase.auth.update({ password: newPassword })
      if (error) throw error

      alert('비밀번호가 변경되었습니다. 새 비밀번호로 로그인해 주세요.')
      await supabase.auth.signOut()
      navigate('/login')
    } catch (error) {
      console.error('비밀번호 재설정 오류:', error)
      alert('비밀번호 변경에 실패했습니다: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-start justify-center p-4 pt-4" style={{ backgroundColor: '#f5f5f5' }}>
      <div className="w-full max-w-md bg-white rounded-lg shadow-md p-8">
        <div className="text-center mb-6">
          <div className="flex items-center justify-center gap-3">
            <img
              src="/images/logo.png"
              alt="LAS Book Logo"
              className="h-16"
            />
            <h1 className="text-3xl font-bold" style={{ color: '#249689' }}>비밀번호 재설정</h1>
          </div>
        </div>

        {!hasSession ? (
          <div className="space-y-4">
            <p className="text-center" style={{ color: '#666666', fontSize: '14px' }}>
              재설정 링크가 만료되었거나 올바르지 않습니다.<br />
              관리자에게 재설정 메일을 다시 요청해 주세요.
            </p>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="w-full py-3 rounded-lg font-bold border-2 hover:bg-gray-50"
              style={{ borderColor: '#cccccc', fontSize: '16px' }}
            >
              로그인으로 이동
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="flex items-center gap-2 mb-1 font-bold" style={{ fontSize: '15px' }}>
                <span>🔒</span>
                <span>새 비밀번호</span>
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="8자 이상 입력하세요"
                required
                className="w-full px-4 py-2 border border-gray-300"
                style={{ borderRadius: '10px', fontSize: '15px' }}
              />
            </div>

            <div>
              <label className="flex items-center gap-2 mb-1 font-bold" style={{ fontSize: '15px' }}>
                <span>🔒</span>
                <span>새 비밀번호 확인</span>
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="새 비밀번호를 한 번 더 입력하세요"
                required
                className="w-full px-4 py-2 border border-gray-300"
                style={{ borderRadius: '10px', fontSize: '15px' }}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-lg font-bold text-white hover:opacity-90 mt-6"
              style={{ backgroundColor: '#249689', fontSize: '16px' }}
            >
              {loading ? '변경 중...' : '비밀번호 변경'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
