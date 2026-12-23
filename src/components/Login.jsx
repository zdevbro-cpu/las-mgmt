import { useState } from 'react'
import { supabase } from '../lib/supabase'

export default function Login({ onNavigate, onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      // 1. Supabase Auth로 로그인 시도 (v1 정석 방식: object-based)
      const { user: authUser, error: authError } = await supabase.auth.signIn({
        email,
        password
      })

      let userData = null

      if (authError) {
        // [수정] 임시 비밀번호 폴백 로직 추가
        const isTemporaryPassword = password === 'las0000' || password === '123456'
        
        if (isTemporaryPassword) {
          // 임시 비밀번호 확인은 DB 함수(is_temp_password)로 처리. 맞으면 로그인 대신 재설정 안내
          const { data: isTemp, error: tempCheckError } = await supabase
            .rpc('is_temp_password', { p_email: email, p_password: password })

          if (!tempCheckError && isTemp === true) {
            const wantsReset = window.confirm('임시 비밀번호입니다. 비밀번호를 재설정해야 사용할 수 있어요.\n\n' + email + ' 로 재설정 메일을 보낼까요?')
            if (wantsReset) {
              const { error: resetError } = await supabase.auth.api.resetPasswordForEmail(email, {
                redirectTo: window.location.origin + '/reset-password'
              })
              if (resetError) {
                alert('재설정 메일 발송에 실패했습니다.\n\n오류: ' + resetError.message)
              } else {
                alert('재설정 메일을 보냈습니다. 메일의 링크에서 새 비밀번호를 정한 뒤 다시 로그인해 주세요.')
              }
            }
            return
          } else {
            alert('이메일 또는 비밀번호가 올바르지 않습니다.\n\n오류: ' + authError.message)
            return
          }
        } else {
          alert('이메일 또는 비밀번호가 올바르지 않습니다.\n\n오류: ' + authError.message)
          return
        }
      } else {
        // [기존] 정상 Auth 로그인 성공 시 프로필 조회 (중복 데이터 대응 로직 추가)
        const { data: profiles, error: profileError } = await supabase
          .from('users')
          .select('*')
          .eq('auth_uid', authUser.id)

        if (profileError) {
          alert('사용자 정보를 불러올 수 없습니다.\n\n오류: ' + profileError.message)
          return
        }

        if (profiles && profiles.length > 0) {
          // 중복이 있을 경우 이메일이 일치하는 것을 우선 선택
          userData = profiles.find(p => p.email === email) || profiles[0]
        } else {
          // [추가] auth_uid로 못 찾은 경우 이메일로 다시 한번 검색 (Mismatched UID 복구)
          console.log('⚠️ auth_uid 매칭 실패, 이메일로 재조회 시도:', email)
          const { data: emailMatches, error: emailError } = await supabase
            .from('users')
            .select('*')
            .eq('email', email)

          if (!emailError && emailMatches && emailMatches.length > 0) {
            userData = emailMatches[0]
            // 찾은 경우 현재 auth_uid와 연결 (Self-Healing)
            await supabase
              .from('users')
              .update({ auth_uid: authUser.id })
              .eq('id', userData.id)
            console.log('✅ auth_uid 자동 복구 완료:', email)
          } else {
            alert('사용자 정보를 불러올 수 없습니다.\n\n이유: 등록되지 않은 사용자이거나 정보가 일치하지 않습니다.')
            return
          }
        }
      }

      // 승인 상태 확인
      if (userData.status !== 'approved') {
        alert('관리자 승인 대기 중입니다. 승인 후 로그인이 가능합니다.')
        if (authUser) await supabase.auth.signOut()
        return
      }

      // 로그인 성공
      onLogin(userData)

    } catch (error) {
      console.error('로그인 오류:', error)
      alert('로그인에 실패했습니다: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  // 비밀번호 찾기: 입력한 이메일로 재설정 메일 발송
  const handleForgotPassword = async () => {
    if (!email) {
      alert('위 이메일 칸에 가입한 이메일을 먼저 입력해 주세요.')
      return
    }
    if (!confirm(`${email} 로 비밀번호 재설정 메일을 보낼까요?`)) return

    const { error } = await supabase.auth.api.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + '/reset-password'
    })

    if (error) {
      alert('메일 발송에 실패했습니다. 잠시 후 다시 시도해 주세요.\n\n오류: ' + error.message)
      return
    }
    alert('비밀번호 재설정 메일을 보냈습니다.\n메일의 링크를 눌러 새 비밀번호를 정해 주세요.')
  }

  return (
    <div className="min-h-screen flex items-start justify-center p-4 pt-4" style={{ backgroundColor: '#f5f5f5' }}>
      <div className="w-full max-w-md bg-white rounded-lg shadow-md p-8">
        <div className="text-center mb-6">
          <p className="text-sm mb-4" style={{ color: '#249689' }}>
            LAS 매장관리 시스템에 오신것을 환영합니다.
          </p>
          <div className="flex items-center justify-center gap-3">
            <img 
              src="/images/logo.png" 
              alt="LAS Book Logo" 
              className="h-16"
            />
            <h1 className="text-3xl font-bold" style={{ color: '#249689' }}>로그인</h1>
          </div>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          {/* 이메일 */}
          <div>
            <label className="flex items-center gap-2 mb-1 font-bold" style={{ fontSize: '15px' }}>
              <span>📧</span>
              <span>이메일</span>
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="이메일을 입력하세요"
              required
              className="w-full px-4 py-2 border border-gray-300"
              style={{ borderRadius: '10px', fontSize: '15px' }}
            />
          </div>

          {/* 비밀번호 */}
          <div>
            <label className="flex items-center gap-2 mb-1 font-bold" style={{ fontSize: '15px' }}>
              <span>🔒</span>
              <span>비밀번호</span>
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="비밀번호를 입력하세요"
              required
              className="w-full px-4 py-2 border border-gray-300"
              style={{ borderRadius: '10px', fontSize: '15px' }}
            />
          </div>

          {/* 로그인 버튼 */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-lg font-bold text-white hover:opacity-90 mt-6"
            style={{ backgroundColor: '#249689', fontSize: '16px' }}
          >
            {loading ? '로그인 중...' : '로그인'}
          </button>

          {/* 취소 버튼 */}
          <button
            type="button"
            onClick={() => onNavigate('hero')}
            className="w-full py-3 rounded-lg font-bold border-2 hover:bg-gray-50"
            style={{ borderColor: '#cccccc', fontSize: '16px' }}
          >
            취소
          </button>
        </form>

        {/* 비밀번호 찾기 */}
        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={handleForgotPassword}
            className="hover:underline"
            style={{ color: '#666666', fontSize: '13px' }}
          >
            비밀번호를 잊으셨나요?
          </button>
        </div>

        <div className="mt-4 text-center">
          <p style={{ color: '#666666', fontSize: '13px' }}>
            아직 직원등록 전 이신가요?{' '}
            <button
              onClick={() => onNavigate('signup')}
              className="font-bold hover:underline"
              style={{ color: '#249689' }}
            >
              직원등록 가기
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}