export const sample = `Machine Learning Foundations

Machine learning is a branch of artificial intelligence in which models learn patterns from data.
A feature is a measurable property of an example, such as the floor area of a house.
A label is the answer a model should predict, such as the sale price.
Supervised learning uses examples with known labels to predict outcomes for new inputs.
Regression is the task of predicting a numerical value.
Classification is the task of assigning an input to a category.
Unsupervised learning looks for patterns without using target labels.
Clustering is a technique for grouping similar observations.

Training and evaluation
The training set is the collection of examples used to fit a model.
A validation set helps us choose settings such as the depth of a decision tree.
Overfitting occurs when a model learns details of training data that do not generalize to new examples.
A deep tree can memorize unusual examples and make unreliable predictions on unseen data.
Regularization can reduce overfitting by discouraging excessive model complexity.
Keep the test set separate until the final evaluation to avoid an overly optimistic result.
When evaluating house prices, compare the model against a simple baseline such as the median training price.
Mean absolute error is the average absolute difference between a predicted value and its true value.
Smaller errors indicate closer predictions on that test set, but the result depends on how well the sample represents future houses.`
