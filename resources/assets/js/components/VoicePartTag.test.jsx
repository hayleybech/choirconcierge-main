import React from 'react';
import { render, screen } from '@testing-library/react';
import VoicePartTag from './VoicePartTag';

describe('VoicePartTag', () => {
	it('renders the voice-part title', () => {
		render(<VoicePartTag title="Soprano" colour="blue" />);

		expect(screen.getByText('Soprano')).toBeTruthy();
	});
});
