from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.messages import HumanMessage, AIMessage


class PortfolioAssistant:
    def __init__(self, llm, vector_store, system_prompt):
        self.llm = llm
        self.vector_store = vector_store
        self.system_prompt = system_prompt

        self.retriever = self.vector_store.as_retriever(
            search_kwargs={"k": 5}
        )

        self.prompt = ChatPromptTemplate.from_messages([
            ("system", self.system_prompt),
            MessagesPlaceholder(variable_name="chat_history"),
            ("human", """
Use the following information to answer the visitor's question.

Retrieved Context:
{context}

Question:
{question}

Answer accurately using the retrieved context.
""")
        ])

    def retrieve_context(self, question):
        documents = self.retriever.invoke(question)

        if not documents:
            return "No relevant information was found."

        context_parts = []

        for document in documents:
            source = document.metadata.get(
                "source", "Profile document"
            )

            page = document.metadata.get("page")

            source_info = f"Source: {source}"

            if page is not None:
                source_info += f", Page: {page + 1}"

            context_parts.append(
                f"{source_info}\n{document.page_content}"
            )

        return "\n\n".join(context_parts)

    def get_chat_history(self, messages):
        history = []

        for message in messages[-10:]:
            if message.get("role") == "user":
                history.append(
                    HumanMessage(content=message["content"])
                )

            elif message.get("role") == "assistant":
                history.append(
                    AIMessage(content=message["content"])
                )

        return history

    def get_response(self, question, messages):
        context = self.retrieve_context(question)

        chat_history = self.get_chat_history(messages)

        formatted_prompt = self.prompt.invoke({
            "context": context,
            "question": question,
            "chat_history": chat_history
        })

        response = self.llm.invoke(formatted_prompt)

        return response.content