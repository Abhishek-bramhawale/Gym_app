import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { supabase } from '@/lib/supabase';

export default function Index() {
  const [hasSession, setHasSession] = useState<boolean | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setHasSession(!!data.session);
    });
  }, []);

  if (hasSession === null) {
    return (
      <View className="flex-1 items-center justify-center bg-[#F7F7F8]">
        <ActivityIndicator color="#E0301E" />
      </View>
    );
  }

  return <Redirect href={hasSession ? '/(tabs)' : '/(auth)/login'} />;
}
