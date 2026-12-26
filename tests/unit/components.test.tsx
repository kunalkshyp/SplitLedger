import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { StatusMark } from '@/components/motion/StatusMark';
import { Button } from '@/components/ui/Button';
import { ThemeProvider } from '@/theme/ThemeProvider';

describe('UI & Motion Components', () => {
  it('renders StatusMark with accessible text and non-color label', async () => {
    const { getByText } = await render(
      <ThemeProvider preference="dark">
        <StatusMark type="success" message="Expense saved." />
      </ThemeProvider>,
    );
    expect(getByText('CONFIRMED')).toBeTruthy();
    expect(getByText('Expense saved.')).toBeTruthy();
  });

  it('fires Button onPress when enabled and ignores when disabled', async () => {
    const onPress = jest.fn();
    const { getByText, rerender } = await render(
      <ThemeProvider preference="dark">
        <Button title="Save" onPress={onPress} />
      </ThemeProvider>,
    );

    await fireEvent.press(getByText('Save'));
    expect(onPress).toHaveBeenCalledTimes(1);

    await rerender(
      <ThemeProvider preference="dark">
        <Button title="Save" onPress={onPress} disabled />
      </ThemeProvider>,
    );
    await fireEvent.press(getByText('Save'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
