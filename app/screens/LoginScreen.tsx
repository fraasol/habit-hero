// src/screens/LoginScreen.tsx
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useAuth } from '../contexts/AuthContext';

export function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // Tiriamo fuori le funzioni dal nostro AuthContext
  const { loginWithGoogle, loginWithEmail, registerWithEmail } = useAuth();

  const handleEmailLogin = async () => {
    if (!email || !password) {
      Alert.alert('Errore', 'Inserisci email e password.');
      return;
    }
    try {
      await loginWithEmail(email, password);
    } catch (error: any) {
      Alert.alert('Errore di Accesso', error.message);
    }
  };

  const handleEmailRegister = async () => {
    if (!email || !password) {
      Alert.alert('Errore', 'Inserisci email e password per registrarti.');
      return;
    }
    try {
      await registerWithEmail(email, password);
    } catch (error: any) {
      Alert.alert('Errore di Registrazione', error.message);
    }
  };

  return (
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.formContainer}>
        <Text style={styles.title}>Habit Hero 🦸‍♂️</Text>
        <Text style={styles.subtitle}>Riprendi il controllo delle tue abitudini</Text>

        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor="#8a7d6b"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        
        <TextInput
          style={styles.input}
          placeholder="Password"
          placeholderTextColor="#8a7d6b"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        {/* Bottoni Email/Password */}
        <TouchableOpacity style={styles.primaryButton} onPress={handleEmailLogin}>
          <Text style={styles.primaryButtonText}>Accedi</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.secondaryButton} onPress={handleEmailRegister}>
          <Text style={styles.secondaryButtonText}>Crea un nuovo account</Text>
        </TouchableOpacity>

        {/* Divisore */}
        <View style={styles.dividerContainer}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>OPPURE</Text>
          <View style={styles.dividerLine} />
        </View>

        {/* Bottone Google */}
        <TouchableOpacity style={styles.googleButton} onPress={loginWithGoogle}>
          <Text style={styles.googleButtonText}>Accedi con Google</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fdfaf4',
    justifyContent: 'center',
  },
  formContainer: {
    paddingHorizontal: 30,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#3d6b4f',
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 16,
    color: '#8a7d6b',
    textAlign: 'center',
    marginBottom: 40,
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e2d9c8',
    borderRadius: 8,
    padding: 15,
    marginBottom: 15,
    fontSize: 16,
    color: '#333',
  },
  primaryButton: {
    backgroundColor: '#3d6b4f',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  secondaryButton: {
    padding: 15,
    alignItems: 'center',
    marginTop: 5,
  },
  secondaryButtonText: {
    color: '#3d6b4f',
    fontSize: 16,
    fontWeight: '600',
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 30,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#e2d9c8',
  },
  dividerText: {
    marginHorizontal: 10,
    color: '#8a7d6b',
    fontSize: 14,
  },
  googleButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e2d9c8',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  googleButtonText: {
    color: '#333',
    fontSize: 16,
    fontWeight: '600',
  },
});