import React, { useEffect } from 'react';
import { useForm } from '@inertiajs/react';
import Dialog from '../../components/Dialog';
import Error from '../../components/inputs/Error';
import Form from '../../components/Form';
import Label from '../../components/inputs/Label';
import TextInput from '../../components/inputs/TextInput';
import useRoute from '../../hooks/useRoute';

const DeleteChannelDialog = ({ category, setCategory }) => {
	const { route } = useRoute();
	const { data, setData, delete: deleteRequest, errors, processing } = useForm({
		confirmation: '',
	});

	useEffect(() => {
		setData('confirmation', '');
	}, [category, setData]);

	const setIsOpen = isOpen => {
		if (!isOpen) {
			setCategory(null);
		}
	};

	function destroy(event) {
		event.preventDefault();
		deleteRequest(route('forum.categories.destroy', { forum_category: category.id }), {
			onSuccess: () => setCategory(null),
		});
	}

	return (
		<Dialog
			title="Delete channel"
			okLabel="Delete channel"
			onOk={destroy}
			okColour="danger"
			okDisabled={data.confirmation !== 'DELETE'}
			isOpen={!!category}
			setIsOpen={setIsOpen}
			processing={processing}
		>
			<Form onSubmit={destroy}>
				<div className="flex flex-col gap-y-4">
					<p>This will delete the #{category?.title} channel.</p>
					<div>
						<Label label="Type DELETE to confirm" forInput="confirmation" />
						<TextInput
							name="confirmation"
							value={data.confirmation}
							updateFn={value => setData('confirmation', value)}
						/>
						{errors.confirmation && <Error>{errors.confirmation}</Error>}
					</div>
				</div>
			</Form>
		</Dialog>
	);
};

export default DeleteChannelDialog;