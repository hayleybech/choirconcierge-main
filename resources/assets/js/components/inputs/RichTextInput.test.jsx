import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, vi } from 'vitest';
import RichTextInput from './RichTextInput';

vi.mock('./RichTextMenu', () => ({ default: () => null }));

beforeAll(() => {
	document.elementFromPoint = () => null;
	Range.prototype.getBoundingClientRect = () => ({ top: 0, right: 0, bottom: 0, left: 0, width: 0, height: 0 });
	Range.prototype.getClientRects = () => [];
});

it('shows singer avatars in mention suggestions and inserts a membership reference', async () => {
	const user = userEvent.setup();
	const updateFn = vi.fn();
	render(
		<RichTextInput
			value=""
			updateFn={updateFn}
			ariaLabel="Thread message"
			mentionableSingers={[{ id: 42, name: 'Avery Singer', avatar_url: '/avery.jpg' }]}
		/>
	);

	await user.type(screen.getByRole('textbox', { name: 'Thread message' }), '@av');
	const suggestion = await screen.findByRole('option', { name: /Avery Singer/ });

	expect(
		within(suggestion)
			.getByRole('img', { name: 'Avery Singer' })
			.getAttribute('src')
	).toBe('/avery.jpg');
	await user.click(suggestion);

	await waitFor(() => expect(updateFn).toHaveBeenLastCalledWith(expect.stringContaining('data-mention-id="42"')));
});

it('loads saved rich text into the editor when editing', async () => {
	render(<RichTextInput value="<p>Previously saved thread text</p>" updateFn={vi.fn()} ariaLabel="Message" />);

	expect(await screen.findByText('Previously saved thread text')).toBeTruthy();
});
