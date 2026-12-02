import React from 'react';
import { useForm } from '@inertiajs/react';
import Button from '../../components/inputs/ButtonV2';
import ButtonLink from '../../components/inputs/ButtonLinkV2';
import CheckboxGroup from '../../components/inputs/CheckboxGroup';
import Error from '../../components/inputs/Error';
import Form from '../../components/Form';
import FormFooter from '../../components/FormFooter';
import FormSection from '../../components/FormSection';
import FormWrapper from '../../components/FormWrapper';
import Help from '../../components/inputs/Help';
import Label from '../../components/inputs/Label';
import TextInput from '../../components/inputs/TextInput';
import TextareaInput from '../../components/inputs/TextareaInput';
import useRoute from '../../hooks/useRoute';

const CategoryForm = ({ category, ensembles }) => {
	const { route } = useRoute();
	const { data, setData, post, put, processing, errors } = useForm({
		title: category?.title ?? '',
		description: category?.description ?? '',
		ensemble_ids: category?.ensembles?.map(ensemble => ensemble.id) ?? [],
	});

	const submit = event => {
		event.preventDefault();

		if (category) {
			put(route('forum.categories.update', { forum_category: category.id }));
			return;
		}

		post(route('forum.categories.store'));
	};

	return (
		<FormWrapper>
			<Form onSubmit={submit}>
				<FormSection title="Channel Details" description="Set a name and choose which singers can access this channel.">
					<div className="sm:col-span-6">
						<Label label="Channel name" forInput="title" />
						<TextInput
							name="title"
							value={data.title}
							updateFn={value => setData('title', value)}
							hasErrors={!!errors.title}
							maxLength={255}
							required
						/>
						{errors.title && <Error>{errors.title}</Error>}
					</div>
					<div className="sm:col-span-6">
						<Label label="Description" forInput="description" />
						<TextareaInput
							name="description"
							value={data.description}
							updateFn={value => setData('description', value)}
							hasErrors={!!errors.description}
							rows={3}
							otherProps={{ maxLength: 1000 }}
						/>
						{errors.description && <Error>{errors.description}</Error>}
					</div>
					<fieldset className="sm:col-span-6">
						<legend className="text-sm text-gray-700">Available to ensembles</legend>
						<CheckboxGroup
							name="ensemble_ids"
							options={ensembles}
							value={data.ensemble_ids}
							updateFn={value => setData('ensemble_ids', value)}
						/>
						<Help>
							Select ensembles to restrict this channel. With no ensembles selected, it is available to all active choir
							members.
						</Help>
						{(errors.ensemble_ids || errors['ensemble_ids.0']) && (
							<Error>{errors.ensemble_ids || errors['ensemble_ids.0']}</Error>
						)}
					</fieldset>
				</FormSection>
				<FormFooter>
					<ButtonLink href={route('forum.categories.index')}>Cancel</ButtonLink>
					<Button intent="primary" weight="solid" type="submit" className="ml-3" disabled={processing}>
						Save
					</Button>
				</FormFooter>
			</Form>
		</FormWrapper>
	);
};

export default CategoryForm;