import React from 'react';
import { useForm } from '@inertiajs/react';
import Button from '../../components/inputs/ButtonV2';
import useRoute from '../../hooks/useRoute';

const CategoryForm = ({ category, ensembles, onCancel }) => {
	const { route } = useRoute();
	const { data, setData, post, put, processing, errors } = useForm({
		title: category?.title ?? '',
		is_choir_wide: category?.is_choir_wide ?? true,
		ensemble_ids: category?.ensembles?.map(ensemble => ensemble.id) ?? [],
	});

	const submit = event => {
		event.preventDefault();
		const options = { preserveScroll: true, onSuccess: onCancel };

		if (category) {
			put(route('forum.categories.update', { forum_category: category.id }), options);
			return;
		}

		post(route('forum.categories.store'), options);
	};

	return (
		<form onSubmit={submit} className="space-y-5 rounded-lg border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
			<h2 className="text-lg font-semibold text-gray-900">{category ? 'Edit channel' : 'Create channel'}</h2>
			<div>
				<label htmlFor="forum-channel-title" className="mb-1 block text-sm font-medium text-gray-700">
					Channel name
				</label>
				<input
					id="forum-channel-title"
					name="title"
					value={data.title}
					onChange={event => setData('title', event.target.value)}
					className="block w-full rounded-md border-gray-300 shadow-sm focus:border-purple-500 focus:ring-purple-500"
					maxLength={255}
					required
				/>
				{errors.title && <p className="mt-1 text-sm text-red-700">{errors.title}</p>}
			</div>
			<div>
				<label className="mb-2 flex items-center gap-2 text-sm font-medium text-gray-700">
					<input
						type="checkbox"
						checked={data.is_choir_wide}
						onChange={event => setData('is_choir_wide', event.target.checked)}
						className="rounded border-gray-300 text-purple-700 focus:ring-purple-500"
					/>
					Available to all active choir members
				</label>
				<select
					id="forum-channel-ensembles"
					name="ensemble_ids"
					multiple
					value={data.ensemble_ids.map(String)}
					disabled={data.is_choir_wide}
					onChange={event =>
						setData(
							'ensemble_ids',
							Array.from(event.target.selectedOptions, option => Number(option.value))
						)
					}
					className="block min-h-32 w-full rounded-md border-gray-300 shadow-sm focus:border-purple-500 focus:ring-purple-500 disabled:bg-gray-100"
				>
					{ensembles.map(ensemble => (
						<option key={ensemble.id} value={ensemble.id}>
							{ensemble.name}
						</option>
					))}
				</select>
				<p className="mt-1 text-xs text-gray-500">
					Uncheck the box to restrict this channel to selected ensembles.
				</p>
				{(errors.ensemble_ids || errors['ensemble_ids.0']) && (
					<p className="mt-1 text-sm text-red-700">{errors.ensemble_ids || errors['ensemble_ids.0']}</p>
				)}
			</div>
			<div className="flex justify-end gap-2">
				<Button weight="clear" onClick={onCancel}>
					Cancel
				</Button>
				<Button type="submit" intent="primary" disabled={processing}>
					{processing ? 'Saving…' : 'Save channel'}
				</Button>
			</div>
		</form>
	);
};

export default CategoryForm;