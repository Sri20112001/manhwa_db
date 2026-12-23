import { useState } from 'react';
import { Platform, TextInput, View, type TextInputProps } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';

import { cn } from '@manhwa/shared/lib/cn';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';
import { iconTokens } from '@manhwa/ui/theme/tokens';

interface InputProps extends Omit<TextInputProps, 'className'> {
  leadingIcon?: LucideIcon;
  trailing?: React.ReactNode;
  containerClassName?: string;
  mono?: boolean;
}

const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

export function Input({
  leadingIcon: LeadingIcon,
  trailing,
  containerClassName,
  mono,
  style,
  onFocus,
  onBlur,
  ...props
}: InputProps) {
  const colors = useThemeColors();
  const [focused, setFocused] = useState(false);

  return (
    <View
      className={cn(
        'flex-row items-center gap-sm rounded-md border bg-elevated px-md',
        focused ? 'border-foreground' : 'border-border',
        containerClassName,
      )}
    >
      {LeadingIcon ? (
        <LeadingIcon
          size={iconTokens.size.inline}
          strokeWidth={iconTokens.stroke}
          color={focused ? colors.foreground : colors.muted}
        />
      ) : null}
      <TextInput
        placeholderTextColor={colors.muted}
        selectionColor={colors.foreground}
        {...props}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        className="h-11 flex-1 text-body text-foreground"
        style={[mono ? { fontFamily: MONO } : null, style]}
      />
      {trailing}
    </View>
  );
}
