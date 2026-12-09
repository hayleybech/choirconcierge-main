import React from 'react';
import { useForm } from '@inertiajs/react';
import Button from '../../../components/inputs/ButtonV2';
import RichTextInput from '../../../components/inputs/RichTextInput';
import useRoute from '../../../hooks/useRoute';

const ReplyEditor = ({ reply, onCancel, mentionableSingers = [] }) => {
	const { route } = useRoute();
	const { data, setData, put, processing, errors } = useForm({ body: reply.body ?? '' });

	const submit = event => {
		event.preventDefault();
		put(route('forum.replies.update', { forum_reply: reply.id }), {
			preserveScroll: true,
			onSuccess: onCancel,
		});
	};

	return (
		<form onSubmit={submit} className="space-y-4">
			<label htmlFor={`edit-reply-${reply.id}`} className="block text-sm font-medium text-gray-700">
				Edit reply (Markdown supported)
			</label>
			<RichTextInput
				id={`edit-reply-${reply.id}`}
				ariaLabel="Edit reply (Markdown supported)"
				value={data.body}
				updateFn={value => setData('body', value)}
				mentionableSingers={mentionableSingers}
				max={20000}
				required
			/>
			{errors.body && <p className="text-sm text-red-700">{errors.body}</p>}
			<div className="flex justify-end gap-2">
				<Button weight="clear" onClick={onCancel}>
					Cancel
				</Button>
				<Button type="submit" intent="primary" disabled={processing}>
					Save reply
				</Button>
			</div>
		</form>
	);
};

export default ReplyEditor;
