import React from 'react';
import { useForm } from '@inertiajs/react';
import Button from '../../../components/inputs/ButtonV2';
import RichTextInput from '../../../components/inputs/RichTextInput';
import useRoute from '../../../hooks/useRoute';

const ReplyComposer = ({ topicId, parentId, onCancel, mentionableSingers = [] }) => {
	const { route } = useRoute();
	const { data, setData, post, processing, errors } = useForm({ body: '', parent_id: parentId });

	const submit = event => {
		event.preventDefault();
		post(route('forum.topics.replies.store', { forum_topic: topicId }), {
			preserveScroll: true,
			onSuccess: () => {
				setData('body', '');
				onCancel?.();
			},
		});
	};

	return (
		<form onSubmit={submit} className="space-y-4 px-5 py-2 border-y border-gray-100 sm:px-6 py-4">
			<label htmlFor={`reply-body-${parentId ?? 'topic'}`} className="block text-sm font-medium text-gray-700">
				{parentId ? 'Reply to this message (Markdown supported)' : 'Add a reply (Markdown supported)'}
			</label>
			<RichTextInput
				id={`reply-body-${parentId ?? 'topic'}`}
				ariaLabel={parentId ? 'Reply to this message' : 'Add a reply'}
				value={data.body}
				updateFn={value => setData('body', value)}
				mentionableSingers={mentionableSingers}
				max={20000}
				required
			/>
			{errors.body && <p className="text-sm text-red-700">{errors.body}</p>}
			{errors.parent_id && <p className="text-sm text-red-700">{errors.parent_id}</p>}
			{errors.topic && <p className="text-sm text-red-700">{errors.topic}</p>}
			<div className="flex justify-end gap-2">
				{onCancel && (
					<Button weight="clear" size="sm" onClick={onCancel}>
						Cancel
					</Button>
				)}
				<Button type="submit" intent="primary" size="sm" disabled={processing}>
					Post reply
				</Button>
			</div>
		</form>
	);
};

export default ReplyComposer;
