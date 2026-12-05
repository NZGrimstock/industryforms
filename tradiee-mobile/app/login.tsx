import { useState } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert, Linking,
} from 'react-native'
import { router } from 'expo-router'
import { supabase } from '@/lib/supabase'
import { SIGNUP_URL } from './signup'

export default function LoginScreen() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)

  async function signIn() {
    if (!email || !password) { Alert.alert('Enter email and password'); return }
    setLoading(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)
    if (error) Alert.alert('Sign in failed', error.message)
    else router.replace('/(tabs)/jobs')
  }

  async function forgotPassword() {
    if (!email) { Alert.alert('Enter your email first', 'Type your email above, then tap Forgot password.'); return }
    setLoading(true)
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${process.env.EXPO_PUBLIC_API_URL}/reset-password`,
    })
    setLoading(false)
    // Don't reveal whether the account exists.
    Alert.alert('Check your email', `If an account exists for ${email.trim()}, we've sent a link to reset your password.`)
    if (error) console.warn('reset email error', error.message)
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.card}>
        <View style={styles.logoRow}>
          <View style={styles.logoBox}>
            <Text style={styles.logoText}>T</Text>
          </View>
          <Text style={styles.logoName}>IndustryForms</Text>
        </View>

        <Text style={styles.title}>Sign in</Text>

        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor="#6b7280"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
        />
        <View style={styles.passwordRow}>
          <TextInput
            style={styles.passwordInput}
            placeholder="Password"
            placeholderTextColor="#6b7280"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            autoComplete="password"
          />
          <TouchableOpacity style={styles.eyeButton} onPress={() => setShowPassword(v => !v)}>
            <Text style={styles.eyeText}>{showPassword ? '🙈' : '👁️'}</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.button} onPress={signIn} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Sign in</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity onPress={forgotPassword} disabled={loading} style={styles.forgotLink}>
          <Text style={styles.forgotText}>Forgot password?</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => Linking.openURL(SIGNUP_URL)} style={styles.signupLink}>
          <Text style={styles.signupLinkText}>No account? <Text style={styles.signupLinkBold}>Create one free</Text></Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb', justifyContent: 'center', padding: 24 },
  card: { backgroundColor: '#fff', borderRadius: 20, padding: 28, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 12, elevation: 3 },
  logoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 28 },
  logoBox: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#f97316', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  logoText: { color: '#fff', fontWeight: '700', fontSize: 18 },
  logoName: { fontSize: 18, fontWeight: '700', color: '#111827' },
  title: { fontSize: 22, fontWeight: '700', color: '#111827', marginBottom: 20 },
  input: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, padding: 14, fontSize: 15, color: '#111827', marginBottom: 12, backgroundColor: '#f9fafb' },
  passwordRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, backgroundColor: '#f9fafb', marginBottom: 12 },
  passwordInput: { flex: 1, padding: 14, fontSize: 15, color: '#111827' },
  eyeButton: { paddingHorizontal: 14, justifyContent: 'center' },
  eyeText: { fontSize: 18 },
  button: { backgroundColor: '#f97316', borderRadius: 12, padding: 15, alignItems: 'center', marginTop: 4 },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  forgotLink: { alignItems: 'center', marginTop: 14 },
  forgotText: { fontSize: 14, color: '#f97316', fontWeight: '600' },
  signupLink: { alignItems: 'center', marginTop: 16 },
  signupLinkText: { fontSize: 14, color: '#6b7280' },
  signupLinkBold: { color: '#f97316', fontWeight: '600' },
})
