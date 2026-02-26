"""CrewAI Setup for Answer Sheet Mapping - Accuracy Mode Only"""

import yaml
from pathlib import Path
from crewai import Agent, Task, Crew, Process


class AnswerCheckerCrew:
    """Crew for mapping student answers with zero-hallucination accuracy mode"""

    def __init__(self):
        """Initialize the crew with config files"""
        config_dir = Path(__file__).parent / "config"

        # Load configurations (use UTF-8 for Unicode characters)
        with open(config_dir / "agents.yaml", 'r', encoding='utf-8') as f:
            self.agents_config = yaml.safe_load(f)

        with open(config_dir / "tasks.yaml", 'r', encoding='utf-8') as f:
            self.tasks_config = yaml.safe_load(f)

    def create_agent(self) -> Agent:
        """Create the answer mapper agent"""
        config = self.agents_config['answer_mapper']

        return Agent(
            role=config['role'],
            goal=config['goal'],
            backstory=config['backstory'],
            verbose=True,
            allow_delegation=False,
            max_iter=25
        )

    # ==================== ACCURACY MODE METHODS ====================

    def create_chunked_task_accuracy(self, agent: Agent, chunk_text: str, question_format: str,
                                    expected_keys: list, current_pages: list = None,
                                    incomplete_answers: dict = None) -> Task:
        """
        Create chunked processing task for ACCURACY MODE (zero hallucination)

        Args:
            agent: The agent to assign the task to
            chunk_text: Text from current chunk
            question_format: Question numbering format (REQUIRED in accuracy mode)
            expected_keys: List of allowed keys ["Q1.i", "Q1.ii", "Q2.a", ...]
            current_pages: Page numbers in current chunk
            incomplete_answers: Incomplete answers from previous chunks (for continuation only)

        Returns:
            Configured task
        """
        import json

        config = self.tasks_config['map_answers_chunked_accuracy']

        # Build expected keys JSON
        expected_keys_json = json.dumps(expected_keys)

        # Build incomplete context (only for continuation, no inference)
        incomplete_context = ""
        if incomplete_answers:
            incomplete_context = f"""
INCOMPLETE ANSWERS FROM PREVIOUS PASSES (for continuation only):
{json.dumps(incomplete_answers, indent=2)}

IMPORTANT: If you find CONTINUATION text for any incomplete key above,
append it to create the complete answer. Mark as "completed" if answer is now full.
DO NOT create new keys. Only update keys from the incomplete list.
"""

        # Format the description
        description = config['description'].format(
            chunk_text=chunk_text,
            current_pages=current_pages or [],
            question_format=question_format,
            expected_keys_json=expected_keys_json,
            incomplete_context=incomplete_context
        )

        return Task(
            description=description,
            expected_output=config['expected_output'],
            agent=agent
        )

    def run_chunked_accuracy(self, chunk_text: str, question_format: str,
                            expected_keys: list, current_pages: list = None,
                            incomplete_answers: dict = None) -> dict:
        """
        Run the crew to process a single chunk in ACCURACY MODE

        Args:
            chunk_text: Text from current chunk
            question_format: Question numbering format (REQUIRED)
            expected_keys: List of allowed keys (REQUIRED)
            current_pages: Page numbers in current chunk
            incomplete_answers: Incomplete answers from previous chunks

        Returns:
            Result from the crew
        """
        agent = self.create_agent()
        task = self.create_chunked_task_accuracy(
            agent, chunk_text, question_format, expected_keys,
            current_pages, incomplete_answers
        )

        print(f"  🎯 ACCURACY MODE → Creating crew for pages {current_pages}...")
        print(f"  🔑 Expected keys: {len(expected_keys)} keys")
        crew = Crew(
            agents=[agent],
            tasks=[task],
            process=Process.sequential,
            verbose=True,
            tracing=True  # Enable tracing for debugging
        )

        print(f"  → Executing crew for pages {current_pages}...")
        result = crew.kickoff()
        print(f"  ✓ Chunk {current_pages} complete! Check CrewAI dashboard for trace.")
        return result

    # ==================== MODEL ANSWER MAPPING METHODS ====================

    def create_model_answer_agent(self) -> Agent:
        """Create the model answer mapper agent"""
        config = self.agents_config['model_answer_mapper']

        return Agent(
            role=config['role'],
            goal=config['goal'],
            backstory=config['backstory'],
            verbose=True,
            allow_delegation=False,
            max_iter=25
        )

    def create_model_answer_task(self, agent: Agent, question_paper_content: str, model_answer_content: str,
                                 retry_feedback: str = None) -> Task:
        """
        Create the model answer mapping task

        Args:
            agent: The agent to assign the task to
            question_paper_content: Text from question paper
            model_answer_content: Text from model answer paper
            retry_feedback: Optional message to prepend when retrying after invalid output

        Returns:
            Configured task
        """
        config = self.tasks_config['map_model_answers']

        # Format the description with actual content
        description = config['description'].format(
            question_paper_content=question_paper_content or "[NOT AVAILABLE]",
            model_answer_content=model_answer_content or "[NOT AVAILABLE]"
        )
        if retry_feedback:
            description = retry_feedback + "\n\n" + description

        return Task(
            description=description,
            expected_output=config['expected_output'],
            agent=agent
        )

    def run_model_answer_mapping(self, question_paper_content: str, model_answer_content: str,
                                  retry_feedback: str = None) -> dict:
        """
        Run the crew to create answer key from question paper and model answer paper

        Args:
            question_paper_content: Text from question paper (Marker API)
            model_answer_content: Text from model answer paper (Marker API)
            retry_feedback: Optional message when retrying after invalid output

        Returns:
            Result from the crew
        """
        print("  → Creating model answer mapper agent...")
        agent = self.create_model_answer_agent()

        print("  → Creating model answer mapping task...")
        task = self.create_model_answer_task(
            agent, question_paper_content, model_answer_content,
            retry_feedback=retry_feedback
        )

        print("  → Running crew for model answer mapping...")
        crew = Crew(
            agents=[agent],
            tasks=[task],
            process=Process.sequential,
            verbose=True,
            tracing=True  # Enable tracing for debugging
        )

        result = crew.kickoff()
        return result

    def create_model_answer_structure_task(self, agent: Agent, question_paper_content: str) -> Task:
        """Create task to detect question structure only (minimal output)."""
        config = self.tasks_config['map_model_answers_structure']
        description = config['description'].format(
            question_paper_content=question_paper_content or "[NOT AVAILABLE]"
        )
        return Task(
            description=description,
            expected_output=config['expected_output'],
            agent=agent
        )

    def create_model_answer_section_task(self, agent: Agent, question_paper_content: str,
                                         model_answer_content: str, section: str) -> Task:
        """Create task to extract one section only."""
        config = self.tasks_config['map_model_answers_section']
        description = config['description'].format(
            question_paper_content=question_paper_content or "[NOT AVAILABLE]",
            model_answer_content=model_answer_content or "[NOT AVAILABLE]",
            section=section
        )
        return Task(
            description=description,
            expected_output=config['expected_output'].format(section=section),
            agent=agent
        )

    def run_model_answer_structure(self, question_paper_content: str) -> dict:
        """Detect question structure (sections + format) - minimal output."""
        agent = self.create_model_answer_agent()
        task = self.create_model_answer_structure_task(agent, question_paper_content)
        crew = Crew(agents=[agent], tasks=[task], process=Process.sequential, verbose=True, tracing=True)
        result = crew.kickoff()
        return result

    def run_model_answer_section(self, question_paper_content: str, model_answer_content: str,
                                  section: str) -> dict:
        """Extract one section (e.g. Q1) from question + model answer."""
        agent = self.create_model_answer_agent()
        task = self.create_model_answer_section_task(
            agent, question_paper_content, model_answer_content, section
        )
        crew = Crew(agents=[agent], tasks=[task], process=Process.sequential, verbose=True, tracing=True)
        result = crew.kickoff()
        return result

    # ==================== GRADING METHODS ====================

    def create_grader_agent(self) -> Agent:
        """Create the answer grader agent"""
        config = self.agents_config['answer_grader']

        return Agent(
            role=config['role'],
            goal=config['goal'],
            backstory=config['backstory'],
            verbose=True,
            allow_delegation=False,
            max_iter=25
        )

    def create_grading_task(self, agent: Agent, question_number: str, model_answer_key: dict, student_answers: dict) -> Task:
        """
        Create the grading task for one main question

        Args:
            agent: The agent to assign the task to
            question_number: The question number (e.g., "Q1", "Q2")
            model_answer_key: Model answer key with marks for this question
            student_answers: Student answers for this question

        Returns:
            Configured task
        """
        config = self.tasks_config['grade_answers']

        # Convert dicts to formatted strings for better readability
        import json
        model_answer_str = json.dumps(model_answer_key, indent=2, ensure_ascii=False)
        student_answer_str = json.dumps(student_answers, indent=2, ensure_ascii=False)

        # Format the description with actual content
        description = config['description'].format(
            question_number=question_number,
            model_answer_key=model_answer_str,
            student_answers=student_answer_str
        )

        return Task(
            description=description,
            expected_output=config['expected_output'],
            agent=agent
        )

    def run_grading(self, question_number: str, model_answer_key: dict, student_answers: dict) -> dict:
        """
        Run the crew to grade student answers for one main question

        Args:
            question_number: The question number (e.g., "Q1", "Q2")
            model_answer_key: Model answer key with marks for this question
            student_answers: Student answers for this question

        Returns:
            Grading result from the crew
        """
        print(f"  → Creating grader agent for {question_number}...")
        agent = self.create_grader_agent()

        print(f"  → Creating grading task for {question_number}...")
        task = self.create_grading_task(agent, question_number, model_answer_key, student_answers)

        print(f"  → Running crew for grading {question_number}...")
        crew = Crew(
            agents=[agent],
            tasks=[task],
            process=Process.sequential,
            verbose=True,
            tracing=True  # Enable tracing for debugging
        )

        result = crew.kickoff()
        return result
