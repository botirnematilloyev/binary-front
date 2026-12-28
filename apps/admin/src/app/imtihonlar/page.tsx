import { Container } from "@binary/ui";
import { AdminOnly } from "@/features/admin-auth";
import { ExamList } from "@/features/exam-admin";
import { AdminHeader } from "@/widgets/admin-header";

export default function ExamsPage() {
	return (
		<>
			<AdminHeader />
			<Container className="py-8">
				<AdminOnly>
					<ExamList />
				</AdminOnly>
			</Container>
		</>
	);
}
