import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  FlatList,
  Alert,
  SafeAreaView,
  StatusBar,
  Animated,
  Platform,
  ScrollView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

const Stack = createNativeStackNavigator();
const STORAGE_KEY = 'time_capsules';

// ============ HOME SCREEN ============
function HomeScreen({ navigation }) {
  const [capsules, setCapsules] = useState([]);

  const loadCapsules = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        setCapsules(JSON.parse(stored));
      }
    } catch (e) {
      console.error('Failed to load capsules:', e);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', loadCapsules);
    return unsubscribe;
  }, [navigation, loadCapsules]);

  const isUnlocked = (unlockDate) => {
    return new Date() >= new Date(unlockDate);
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const getTimeRemaining = (unlockDate) => {
    const now = new Date();
    const unlock = new Date(unlockDate);
    const diff = unlock - now;

    if (diff <= 0) return 'Ready to open!';

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

    if (days > 0) return `${days}d ${hours}h remaining`;
    if (hours > 0) return `${hours}h remaining`;
    return 'Less than an hour!';
  };

  const deleteCapsule = async (id) => {
    Alert.alert(
      'Delete Capsule',
      'Are you sure you want to delete this capsule forever?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const updated = capsules.filter((c) => c.id !== id);
            setCapsules(updated);
            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
          },
        },
      ]
    );
  };

  const renderCapsule = ({ item }) => {
    const unlocked = isUnlocked(item.unlockDate);

    return (
      <TouchableOpacity
        style={[styles.capsuleCard, unlocked && styles.capsuleCardUnlocked]}
        onPress={() => navigation.navigate('View', { capsule: item })}
        onLongPress={() => deleteCapsule(item.id)}
      >
        <View style={styles.capsuleIcon}>
          <Text style={styles.capsuleEmoji}>{unlocked ? '🔓' : '🔒'}</Text>
        </View>
        <View style={styles.capsuleInfo}>
          <Text style={styles.capsuleTitle} numberOfLines={1}>
            {item.title || 'Untitled Capsule'}
          </Text>
          <Text style={[styles.capsuleDate, unlocked && styles.capsuleDateUnlocked]}>
            {unlocked ? `Unlocked ${formatDate(item.unlockDate)}` : getTimeRemaining(item.unlockDate)}
          </Text>
        </View>
        <Text style={styles.capsuleArrow}>›</Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>⏳ Time Capsules</Text>
        <Text style={styles.headerSubtitle}>Messages to your future self</Text>
      </View>

      {capsules.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>📦</Text>
          <Text style={styles.emptyText}>No capsules yet</Text>
          <Text style={styles.emptySubtext}>Create one to send a message to your future self</Text>
        </View>
      ) : (
        <FlatList
          data={capsules.sort((a, b) => new Date(a.unlockDate) - new Date(b.unlockDate))}
          renderItem={renderCapsule}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContainer}
        />
      )}

      <TouchableOpacity
        style={styles.createButton}
        onPress={() => navigation.navigate('Create')}
      >
        <Text style={styles.createButtonText}>+ New Capsule</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

// ============ CREATE SCREEN ============
function CreateScreen({ navigation }) {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [unlockDate, setUnlockDate] = useState('');
  const [quickSelect, setQuickSelect] = useState(null);

  const quickOptions = [
    { label: '1 Week', days: 7 },
    { label: '1 Month', days: 30 },
    { label: '3 Months', days: 90 },
    { label: '6 Months', days: 180 },
    { label: '1 Year', days: 365 },
  ];

  const selectQuickOption = (days) => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    setUnlockDate(date.toISOString().split('T')[0]);
    setQuickSelect(days);
  };

  const saveCapsule = async () => {
    if (!message.trim()) {
      Alert.alert('Oops', 'Please write a message for your future self!');
      return;
    }

    if (!unlockDate) {
      Alert.alert('Oops', 'Please select when to unlock this capsule!');
      return;
    }

    const unlock = new Date(unlockDate);
    if (unlock <= new Date()) {
      Alert.alert('Oops', 'The unlock date must be in the future!');
      return;
    }

    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      const capsules = stored ? JSON.parse(stored) : [];

      const newCapsule = {
        id: Date.now().toString(),
        title: title.trim() || 'Untitled Capsule',
        message: message.trim(),
        unlockDate: unlock.toISOString(),
        createdAt: new Date().toISOString(),
      };

      capsules.push(newCapsule);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(capsules));

      Alert.alert(
        '✨ Capsule Sealed!',
        `Your message is locked until ${unlock.toLocaleDateString()}`,
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (e) {
      Alert.alert('Error', 'Failed to save capsule');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.createContainer} keyboardShouldPersistTaps="handled">
        <Text style={styles.createLabel}>Title (optional)</Text>
        <TextInput
          style={styles.input}
          placeholder="Give your capsule a name..."
          placeholderTextColor="#666"
          value={title}
          onChangeText={setTitle}
          maxLength={50}
        />

        <Text style={styles.createLabel}>Message to Future You</Text>
        <TextInput
          style={[styles.input, styles.messageInput]}
          placeholder="What do you want to tell your future self?"
          placeholderTextColor="#666"
          value={message}
          onChangeText={setMessage}
          multiline
          textAlignVertical="top"
          maxLength={2000}
        />
        <Text style={styles.charCount}>{message.length}/2000</Text>

        <Text style={styles.createLabel}>Unlock Date</Text>
        <View style={styles.quickOptions}>
          {quickOptions.map((opt) => (
            <TouchableOpacity
              key={opt.days}
              style={[
                styles.quickOption,
                quickSelect === opt.days && styles.quickOptionSelected,
              ]}
              onPress={() => selectQuickOption(opt.days)}
            >
              <Text
                style={[
                  styles.quickOptionText,
                  quickSelect === opt.days && styles.quickOptionTextSelected,
                ]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.orText}>or pick a specific date:</Text>
        <TextInput
          style={styles.input}
          placeholder="YYYY-MM-DD"
          placeholderTextColor="#666"
          value={unlockDate}
          onChangeText={(text) => {
            setUnlockDate(text);
            setQuickSelect(null);
          }}
          keyboardType="numbers-and-punctuation"
        />

        <TouchableOpacity style={styles.sealButton} onPress={saveCapsule}>
          <Text style={styles.sealButtonText}>🔐 Seal Capsule</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

// ============ VIEW SCREEN ============
function ViewScreen({ route, navigation }) {
  const { capsule } = route.params;
  const [revealed, setRevealed] = useState(false);
  const fadeAnim = useState(new Animated.Value(0))[0];
  const scaleAnim = useState(new Animated.Value(0.8))[0];

  const isUnlocked = new Date() >= new Date(capsule.unlockDate);

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const getCountdown = () => {
    const now = new Date();
    const unlock = new Date(capsule.unlockDate);
    const diff = unlock - now;

    if (diff <= 0) return null;

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

    return { days, hours, minutes };
  };

  const revealMessage = () => {
    setRevealed(true);
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 4,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const countdown = getCountdown();

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.viewContainer}>
        <Text style={styles.viewTitle}>{capsule.title}</Text>
        <Text style={styles.viewCreated}>Created {formatDate(capsule.createdAt)}</Text>

        {!isUnlocked ? (
          // LOCKED STATE
          <View style={styles.lockedContainer}>
            <Text style={styles.lockedEmoji}>🔒</Text>
            <Text style={styles.lockedText}>This capsule is sealed</Text>
            <Text style={styles.unlockDateText}>Opens on {formatDate(capsule.unlockDate)}</Text>

            {countdown && (
              <View style={styles.countdownContainer}>
                <View style={styles.countdownItem}>
                  <Text style={styles.countdownNumber}>{countdown.days}</Text>
                  <Text style={styles.countdownLabel}>days</Text>
                </View>
                <View style={styles.countdownItem}>
                  <Text style={styles.countdownNumber}>{countdown.hours}</Text>
                  <Text style={styles.countdownLabel}>hours</Text>
                </View>
                <View style={styles.countdownItem}>
                  <Text style={styles.countdownNumber}>{countdown.minutes}</Text>
                  <Text style={styles.countdownLabel}>min</Text>
                </View>
              </View>
            )}

            <Text style={styles.patientText}>Be patient... good things take time 🌱</Text>
          </View>
        ) : !revealed ? (
          // READY TO OPEN
          <View style={styles.readyContainer}>
            <Text style={styles.readyEmoji}>✨</Text>
            <Text style={styles.readyText}>Your capsule is ready!</Text>
            <Text style={styles.readySubtext}>
              You sealed this message on {formatDate(capsule.createdAt)}
            </Text>
            <TouchableOpacity style={styles.openButton} onPress={revealMessage}>
              <Text style={styles.openButtonText}>🔓 Open Capsule</Text>
            </TouchableOpacity>
          </View>
        ) : (
          // REVEALED MESSAGE
          <Animated.View
            style={[
              styles.messageContainer,
              {
                opacity: fadeAnim,
                transform: [{ scale: scaleAnim }],
              },
            ]}
          >
            <Text style={styles.messageLabel}>Message from your past self:</Text>
            <View style={styles.messageBox}>
              <Text style={styles.messageText}>{capsule.message}</Text>
            </View>
            <Text style={styles.signoff}>
              — You, {formatDate(capsule.createdAt)}
            </Text>
          </Animated.View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ============ APP ============
export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: '#1a1a2e' },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: 'bold' },
          contentStyle: { backgroundColor: '#0f0f1a' },
        }}
      >
        <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Create" component={CreateScreen} options={{ title: 'Create Capsule' }} />
        <Stack.Screen name="View" component={ViewScreen} options={{ title: 'Capsule' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

// ============ STYLES ============
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f1a',
  },
  header: {
    padding: 20,
    paddingTop: Platform.OS === 'android' ? 40 : 20,
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a2e',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#888',
    marginTop: 4,
  },
  listContainer: {
    padding: 15,
    paddingBottom: 100,
  },
  capsuleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a2e',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#2a2a4e',
  },
  capsuleCardUnlocked: {
    borderColor: '#4a9c6d',
    backgroundColor: '#1a2e1a',
  },
  capsuleIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#2a2a4e',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  capsuleEmoji: {
    fontSize: 20,
  },
  capsuleInfo: {
    flex: 1,
  },
  capsuleTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  capsuleDate: {
    fontSize: 13,
    color: '#888',
  },
  capsuleDateUnlocked: {
    color: '#4a9c6d',
  },
  capsuleArrow: {
    fontSize: 24,
    color: '#555',
    marginLeft: 10,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyEmoji: {
    fontSize: 64,
    marginBottom: 20,
  },
  emptyText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#888',
    textAlign: 'center',
  },
  createButton: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    backgroundColor: '#6c5ce7',
    paddingVertical: 16,
    borderRadius: 30,
    alignItems: 'center',
  },
  createButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  createContainer: {
    padding: 20,
  },
  createLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#aaa',
    marginBottom: 8,
    marginTop: 16,
  },
  input: {
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    padding: 16,
    color: '#fff',
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#2a2a4e',
  },
  messageInput: {
    minHeight: 150,
    maxHeight: 250,
  },
  charCount: {
    textAlign: 'right',
    color: '#555',
    fontSize: 12,
    marginTop: 4,
  },
  quickOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  quickOption: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#1a1a2e',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#2a2a4e',
  },
  quickOptionSelected: {
    backgroundColor: '#6c5ce7',
    borderColor: '#6c5ce7',
  },
  quickOptionText: {
    color: '#aaa',
    fontSize: 14,
  },
  quickOptionTextSelected: {
    color: '#fff',
    fontWeight: '600',
  },
  orText: {
    color: '#555',
    fontSize: 13,
    textAlign: 'center',
    marginVertical: 12,
  },
  sealButton: {
    backgroundColor: '#4a9c6d',
    paddingVertical: 18,
    borderRadius: 30,
    alignItems: 'center',
    marginTop: 30,
    marginBottom: 50,
  },
  sealButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  viewContainer: {
    padding: 20,
    alignItems: 'center',
  },
  viewTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
    marginBottom: 8,
  },
  viewCreated: {
    fontSize: 13,
    color: '#666',
    marginBottom: 30,
  },
  lockedContainer: {
    alignItems: 'center',
    padding: 20,
  },
  lockedEmoji: {
    fontSize: 64,
    marginBottom: 20,
  },
  lockedText: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  unlockDateText: {
    fontSize: 16,
    color: '#6c5ce7',
    marginBottom: 30,
  },
  countdownContainer: {
    flexDirection: 'row',
    gap: 20,
    marginBottom: 30,
  },
  countdownItem: {
    alignItems: 'center',
    backgroundColor: '#1a1a2e',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderRadius: 12,
    minWidth: 80,
  },
  countdownNumber: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
  },
  countdownLabel: {
    fontSize: 12,
    color: '#888',
    marginTop: 4,
  },
  patientText: {
    fontSize: 14,
    color: '#555',
    fontStyle: 'italic',
  },
  readyContainer: {
    alignItems: 'center',
    padding: 20,
  },
  readyEmoji: {
    fontSize: 64,
    marginBottom: 20,
  },
  readyText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#4a9c6d',
    marginBottom: 8,
  },
  readySubtext: {
    fontSize: 14,
    color: '#888',
    marginBottom: 30,
    textAlign: 'center',
  },
  openButton: {
    backgroundColor: '#6c5ce7',
    paddingHorizontal: 40,
    paddingVertical: 18,
    borderRadius: 30,
  },
  openButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  messageContainer: {
    width: '100%',
    alignItems: 'center',
  },
  messageLabel: {
    fontSize: 14,
    color: '#888',
    marginBottom: 16,
  },
  messageBox: {
    backgroundColor: '#1a1a2e',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    borderWidth: 1,
    borderColor: '#4a9c6d',
  },
  messageText: {
    fontSize: 18,
    color: '#fff',
    lineHeight: 28,
  },
  signoff: {
    marginTop: 20,
    fontSize: 14,
    color: '#6c5ce7',
    fontStyle: 'italic',
  },
});
